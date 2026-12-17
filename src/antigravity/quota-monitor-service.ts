import * as vscode from "vscode";
import {
    AntigravityQuotaSummaryBucket,
    AntigravityQuotaSummarySnapshot,
    getAntigravityCurrentAccount,
    getAntigravityQuotaSummary,
} from "./hub-auth-client";
import { getManagedAccounts, saveCurrentAccountMetadata } from "./account-registry";
import { attachDetectedImageQuota } from "./image-quota-detector";
import {
    getAccountRemainingPercent,
    getManagedAccountUsageSnapshots,
    refreshExpiredManagedAccountUsageSnapshots,
    saveManagedAccountUsageSnapshot,
} from "./quota-summary-store";
import { recordUsageSnapshotIfAvailable } from "./quota-history-store";

export interface QuotaMonitorConfig {
    intervalMinutes: number;
    reminderEnabled: boolean;
    thresholdPercent: number;
    smartQuotaFallback?: boolean;
    notifyQuotaReset?: boolean;
    autoSwitchOnExhaustion?: boolean;
    autoRoundRobin?: boolean;
    enableQuotaAudio?: boolean;
    autoSwitchTriggerBucket?: "any" | "gemini-5h" | "gemini-weekly" | "claude-gpt";
    quotaAlertScope?: "all" | "gemini" | "claude-gpt";
    autoSwitchThresholdPercent?: number;
    autoSwitchGroupPriority?: string;
}

/**
 * Service for periodically refreshing Antigravity quota in the background
 * and notifying the user when their active quota falls below a safety threshold.
 *
 * Rules respected:
 * - NO aggressive polling (minimum 1 minute safe interval).
 * - NO automatic switching of inactive accounts.
 * - Deduplicated warnings per quota reset window.
 */
export class QuotaMonitorService implements vscode.Disposable {
    private timer?: NodeJS.Timeout;
    private isRefreshing = false;
    private config: QuotaMonitorConfig;
    private notifiedDeduplicationKeys = new Set<string>();
    private resetAlarmTimers = new Map<string, NodeJS.Timeout>();
    private previousRemainingByBucket = new Map<string, number>();
    private lastAutoRotationTime = 0;
    public onAudioChime?: (chime: "restored" | "warning") => Promise<void> | void;

    constructor(
        private readonly context: vscode.ExtensionContext,
        initialConfig: QuotaMonitorConfig,
        private readonly onQuotaUpdated?: (
            usage: AntigravityQuotaSummarySnapshot,
        ) => Promise<void> | void,
    ) {
        this.config = this.sanitizeConfig(initialConfig);
        this.start();
    }

    public updateConfig(newConfig: Partial<QuotaMonitorConfig>): void {
        const oldInterval = this.config.intervalMinutes;
        this.config = this.sanitizeConfig({
            ...this.config,
            ...newConfig,
        });

        if (this.config.intervalMinutes !== oldInterval) {
            this.start();
        }
    }

    public start(): void {
        this.stop();

        if (this.config.intervalMinutes <= 0) {
            return;
        }

        // Safe minimum of 1 minute (60,000 ms) to avoid aggressive polling
        const safeMinutes = Math.max(1, this.config.intervalMinutes);
        const intervalMs = safeMinutes * 60 * 1000;

        this.timer = setInterval(() => {
            void this.checkAndRefreshNow();
        }, intervalMs);
    }

    public stop(): void {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
    }

    public async checkAndRefreshNow(): Promise<AntigravityQuotaSummarySnapshot | null> {
        if (this.isRefreshing) {
            return null;
        }

        this.isRefreshing = true;

        try {
            const current = await getAntigravityCurrentAccount();
            if (!current || !current.email) {
                return null;
            }

            const rawUsage = await getAntigravityQuotaSummary(true);
            const usage = await attachDetectedImageQuota(
                this.context,
                current.email,
                rawUsage,
            );

            // Persist for managed accounts
            const managedAccounts = getManagedAccounts(this.context);
            const normalizedEmail = current.email.trim().toLowerCase();
            const isManaged = managedAccounts.some(
                account => account.email.trim().toLowerCase() === normalizedEmail,
            );

            if (isManaged) {
                await saveManagedAccountUsageSnapshot(
                    this.context,
                    current.email,
                    usage,
                );
                await saveCurrentAccountMetadata(
                    this.context,
                    current,
                );
            }
            await recordUsageSnapshotIfAvailable(
                this.context,
                current.email,
                usage,
            );

            // Auto-replenish expired snapshots of saved accounts whose resetTime has arrived
            await refreshExpiredManagedAccountUsageSnapshots(
                this.context,
                current.email,
            ).catch(() => false);

            // Notify UI listener
            if (this.onQuotaUpdated) {
                await this.onQuotaUpdated(usage);
            }

            // Evaluate low quota reminders
            if (this.config.reminderEnabled && usage.buckets && usage.buckets.length > 0) {
                await this.evaluateLowQuotaBuckets(current.email, usage.buckets);
            }

            return usage;
        } catch {
            // Background monitoring fails silently without breaking the user experience
            return null;
        } finally {
            this.isRefreshing = false;
        }
    }

    private async evaluateLowQuotaBuckets(
        email: string,
        buckets: AntigravityQuotaSummaryBucket[],
    ): Promise<void> {
        interface LowBucketItem {
            bucket: AntigravityQuotaSummaryBucket;
            bucketIdentifier: string;
            windowLabel: string;
            remainingPercent: number;
            dedupKey: string;
        }

        const newLowBuckets: LowBucketItem[] = [];
        const newExhaustedBuckets: LowBucketItem[] = [];

        for (const bucket of buckets) {
            if (typeof bucket.remainingFraction !== "number" || bucket.disabled) {
                continue;
            }

            const remainingPercent = Math.max(
                0,
                Math.min(100, Math.round(bucket.remainingFraction * 100)),
            );

            const bucketTrackKey = `${email.toLowerCase()}:${bucket.bucketId || bucket.displayName || "quota"}`;
            const prevRemaining = this.previousRemainingByBucket.get(bucketTrackKey);
            this.previousRemainingByBucket.set(bucketTrackKey, remainingPercent);

            // Detect sudden/unexpected server-side quota reset (quota jumped upward significantly)
            if (typeof prevRemaining === "number" && remainingPercent >= prevRemaining + 25) {
                for (const k of Array.from(this.notifiedDeduplicationKeys)) {
                    if (k.startsWith(`${email.toLowerCase()}:`)) {
                        this.notifiedDeduplicationKeys.delete(k);
                    }
                }
            }

            const baseBucketName = bucket.displayName || bucket.bucketId || "Quota";
            const modelGroupPrefix =
                bucket.groupDisplayName &&
                !baseBucketName.toLowerCase().includes(bucket.groupDisplayName.toLowerCase())
                    ? `[${bucket.groupDisplayName}] `
                    : "";
            const bucketIdentifier = `${modelGroupPrefix}${baseBucketName}`;
            const resetKey = bucket.resetTime || "ongoing";
            const dedupKey = `${email.toLowerCase()}:${bucketIdentifier}:${resetKey}`;

            const matchesAlertScope = this.matchesAlertScope(bucket);
            if (!matchesAlertScope) {
                continue;
            }

            const autoSwitchThreshold = Math.max(
                0,
                Math.min(30, this.config.autoSwitchThresholdPercent ?? 0),
            );
            const matchesAutoSwitch = this.matchesAutoSwitchTrigger(bucket);

            if (remainingPercent <= autoSwitchThreshold && matchesAutoSwitch) {
                const exhaustKey = `${email.toLowerCase()}:${bucketIdentifier}:exhausted:${resetKey}`;
                if (!this.notifiedDeduplicationKeys.has(exhaustKey)) {
                    this.notifiedDeduplicationKeys.add(exhaustKey);
                    const windowLabel = bucket.window || bucket.description || "current cycle";
                    newExhaustedBuckets.push({
                        bucket,
                        bucketIdentifier,
                        windowLabel,
                        remainingPercent,
                        dedupKey: exhaustKey,
                    });
                    if (bucket.resetTime) {
                        this.scheduleResetAlarm(email, bucketIdentifier, bucket.resetTime);
                    }
                }
            } else if (remainingPercent <= this.config.thresholdPercent) {
                if (!this.notifiedDeduplicationKeys.has(dedupKey)) {
                    const windowLabel = bucket.window || bucket.description || "Window";
                    newLowBuckets.push({
                        bucket,
                        bucketIdentifier,
                        windowLabel,
                        remainingPercent,
                        dedupKey,
                    });
                }
            } else {
                // If quota is above threshold, clear previous deduplication key for this bucket
                this.notifiedDeduplicationKeys.delete(dedupKey);
            }
        }

        // Handle aggregated exhausted buckets (plus any simultaneous low buckets) as a single notification
        if (newExhaustedBuckets.length > 0 && this.config.autoSwitchOnExhaustion !== false) {
            for (const item of newLowBuckets) {
                this.notifiedDeduplicationKeys.add(item.dedupKey);
                if (item.bucket.resetTime) {
                    this.scheduleResetAlarm(email, item.bucketIdentifier, item.bucket.resetTime);
                }
            }
            await this.handleAggregatedExhaustion(
                email,
                newExhaustedBuckets.map(b => ({
                    bucketIdentifier: b.bucketIdentifier,
                    windowLabel: b.windowLabel,
                    bucket: b.bucket,
                })),
                newLowBuckets.map(b => ({
                    bucketIdentifier: b.bucketIdentifier,
                    windowLabel: b.windowLabel,
                    remainingPercent: b.remainingPercent,
                })),
            );
            return;
        }

        if (newLowBuckets.length === 0) {
            return;
        }

        // Mark all low buckets as notified
        for (const item of newLowBuckets) {
            this.notifiedDeduplicationKeys.add(item.dedupKey);
            if (item.bucket.resetTime) {
                this.scheduleResetAlarm(email, item.bucketIdentifier, item.bucket.resetTime);
            }
        }

        // Play warning chime once
        if (this.config.enableQuotaAudio !== false && this.onAudioChime) {
            void this.onAudioChime("warning");
        }

        // Check for best alternative account fallback
        const isSmartFallbackEnabled = this.config.smartQuotaFallback !== false;
        const lowestRemainingPercent = Math.min(...newLowBuckets.map(b => b.remainingPercent));

        let bestCandidate: { email: string; label?: string; percent: number } | undefined;
        if (isSmartFallbackEnabled) {
            const savedAccounts = getManagedAccounts(this.context);
            const usageSnapshots = getManagedAccountUsageSnapshots(this.context);
            const otherAccounts = savedAccounts.filter(
                acc => acc.email.toLowerCase() !== email.toLowerCase(),
            );

            let maxPercent = -1;
            for (const candidate of otherAccounts) {
                const candidatePercent = getAccountRemainingPercent(
                    usageSnapshots[candidate.email.toLowerCase()],
                );
                if (typeof candidatePercent === "number" && candidatePercent > lowestRemainingPercent) {
                    if (candidatePercent > maxPercent) {
                        maxPercent = candidatePercent;
                        bestCandidate = {
                            email: candidate.email,
                            label: candidate.label,
                            percent: candidatePercent,
                        };
                    }
                }
            }
        }

        // Build single concise aggregated message
        let alertMsg = "";
        if (newLowBuckets.length === 1) {
            const single = newLowBuckets[0];
            const cleanName = this.cleanBucketLabel(single.bucketIdentifier);
            if (bestCandidate) {
                const candidateName = bestCandidate.label || bestCandidate.email;
                alertMsg = `Antigravity Account Switcher · Quota Low: ${cleanName} (${single.windowLabel}) is at ${single.remainingPercent}%. Switch to ${candidateName} (${bestCandidate.percent}% quota)?`;
            } else {
                alertMsg = `Antigravity Account Switcher · Quota Alert: ${cleanName} (${single.windowLabel}) is low (${single.remainingPercent}% remaining).`;
            }
        } else {
            const summary = this.formatLowBucketsSummary(newLowBuckets);
            if (bestCandidate) {
                const candidateName = bestCandidate.label || bestCandidate.email;
                alertMsg = `Antigravity Account Switcher · Quota Low: ${summary}. Switch to ${candidateName} (${bestCandidate.percent}% quota)?`;
            } else {
                alertMsg = `Antigravity Account Switcher · Quota Alert: ${summary}.`;
            }
        }

        if (bestCandidate) {
            const candidateName = bestCandidate.label || bestCandidate.email;
            const switchBtn = `Switch to ${candidateName}`;

            void vscode.window
                .showWarningMessage(
                    alertMsg,
                    switchBtn,
                    "Choose Another",
                    "Dismiss",
                )
                .then(selection => {
                    if (selection === switchBtn) {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                            {
                                email: bestCandidate!.email,
                                label: bestCandidate!.label,
                            },
                        );
                    } else if (selection === "Choose Another") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                        );
                    }
                });
        } else {
            void vscode.window
                .showWarningMessage(
                    alertMsg,
                    "Switch Account",
                    "View Details",
                    "Dismiss",
                )
                .then(selection => {
                    if (selection === "Switch Account") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                        );
                    } else if (selection === "View Details") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.accountsView.focus",
                        );
                    }
                });
        }
    }

    private cleanBucketLabel(bucketIdentifier: string): string {
        return bucketIdentifier.replace(/^\[Model Quotas?\]\s*/i, "").trim();
    }

    private formatLowBucketsSummary(
        buckets: Array<{
            bucketIdentifier: string;
            remainingPercent: number;
        }>,
    ): string {
        const sorted = [...buckets].sort((a, b) => a.remainingPercent - b.remainingPercent);
        const maxShown = 2;
        const remainingCount = sorted.length - maxShown;
        const allSamePercent = sorted.every(b => b.remainingPercent === sorted[0].remainingPercent);

        if (sorted.length <= maxShown) {
            const details = sorted
                .map(b => `${this.cleanBucketLabel(b.bucketIdentifier)}: ${b.remainingPercent}%`)
                .join(", ");
            return `Multiple limits are low (${details})`;
        }

        const shown = sorted.slice(0, maxShown);
        if (allSamePercent) {
            const names = shown.map(b => this.cleanBucketLabel(b.bucketIdentifier)).join(", ");
            return `${sorted.length} limits are low at ${sorted[0].remainingPercent}% (${names}, +${remainingCount} more)`;
        }

        const details = shown
            .map(b => `${this.cleanBucketLabel(b.bucketIdentifier)}: ${b.remainingPercent}%`)
            .join(", ");
        return `${sorted.length} limits are low (${details}, +${remainingCount} more)`;
    }

    private formatExhaustedBucketsSummary(
        buckets: Array<{
            bucketIdentifier: string;
            windowLabel: string;
        }>,
    ): string {
        const maxShown = 2;
        if (buckets.length <= maxShown) {
            const details = buckets
                .map(b => `${this.cleanBucketLabel(b.bucketIdentifier)} (${b.windowLabel})`)
                .join(", ");
            return `Multiple limits exhausted — ${details}`;
        }

        const shown = buckets
            .slice(0, maxShown)
            .map(b => this.cleanBucketLabel(b.bucketIdentifier))
            .join(", ");
        const remainingCount = buckets.length - maxShown;
        return `${buckets.length} limits exhausted (${shown}, +${remainingCount} more)`;
    }

    private matchesAutoSwitchTrigger(bucket: AntigravityQuotaSummaryBucket): boolean {
        const rawWin = String(bucket.window || "").toLowerCase();
        if (rawWin === "image-generator") {
            return false;
        }
        const policy = this.config.autoSwitchTriggerBucket || "any";
        if (policy === "any") {
            return true;
        }
        const group = String(bucket.groupDisplayName || "").toLowerCase();
        const isGemini = group.includes("gemini") || String(bucket.bucketId || "").toLowerCase().includes("gemini");
        const isClaudeGpt = group.includes("claude") || group.includes("gpt") || String(bucket.bucketId || "").toLowerCase().includes("3p");

        if (policy === "gemini-5h") {
            return isGemini && rawWin === "5h";
        }
        if (policy === "gemini-weekly") {
            return isGemini && rawWin === "weekly";
        }
        if (policy === "claude-gpt") {
            return isClaudeGpt;
        }
        return true;
    }

    private pickBestCandidate(
        otherAccounts: ReturnType<typeof getManagedAccounts>,
        usageSnapshots: ReturnType<typeof getManagedAccountUsageSnapshots>,
        minPercent: number,
    ): { email: string; label?: string; percent: number } | undefined {
        const priorityGroups = (this.config.autoSwitchGroupPriority || "")
            .split(",")
            .map(g => g.trim().toLowerCase())
            .filter(Boolean);

        const groupRank = (group?: string): number => {
            if (priorityGroups.length === 0) {
                return 0;
            }
            const norm = (group || "").trim().toLowerCase();
            const idx = priorityGroups.indexOf(norm);
            return idx >= 0 ? idx : priorityGroups.length;
        };

        let best: { email: string; label?: string; percent: number; rank: number; pinned: boolean } | undefined;

        for (const candidate of otherAccounts) {
            const pct = getAccountRemainingPercent(
                usageSnapshots[candidate.email.toLowerCase()],
            );
            if (typeof pct !== "number" || pct <= minPercent) {
                continue;
            }
            const rank = groupRank(candidate.group);
            const pinned = Boolean(candidate.pinned);

            if (
                !best ||
                rank < best.rank ||
                (rank === best.rank && pct > best.percent) ||
                (rank === best.rank && pct === best.percent && pinned && !best.pinned)
            ) {
                best = {
                    email: candidate.email,
                    label: candidate.label,
                    percent: pct,
                    rank,
                    pinned,
                };
            }
        }

        return best ? { email: best.email, label: best.label, percent: best.percent } : undefined;
    }

    private async handleAggregatedExhaustion(
        email: string,
        exhaustedBuckets: Array<{
            bucketIdentifier: string;
            windowLabel: string;
            bucket: AntigravityQuotaSummaryBucket;
        }>,
        lowBuckets: Array<{
            bucketIdentifier: string;
            windowLabel: string;
            remainingPercent: number;
        }> = [],
    ): Promise<void> {
        const savedAccounts = getManagedAccounts(this.context);
        const usageSnapshots = getManagedAccountUsageSnapshots(this.context);
        const otherAccounts = savedAccounts.filter(
            acc => acc.email.toLowerCase() !== email.toLowerCase(),
        );

        const bestCandidate = this.pickBestCandidate(otherAccounts, usageSnapshots, 0);

        // Auto-round-robin: switch immediately on first exhausted bucket, then notify once
        if (this.config.autoRoundRobin && bestCandidate) {
            const now = Date.now();
            if (now - this.lastAutoRotationTime > 60000) {
                this.lastAutoRotationTime = now;
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.switchAccount",
                    {
                        email: bestCandidate.email,
                        label: bestCandidate.label,
                    },
                );
                const candidateName = bestCandidate.label || bestCandidate.email;
                void vscode.window.showInformationMessage(
                    `Antigravity Account Switcher (Auto-Round-Robin): Switched to ${candidateName} (${bestCandidate.percent}% available).`,
                );
                if (this.config.enableQuotaAudio !== false && this.onAudioChime) {
                    void this.onAudioChime("warning");
                }
                return;
            }
        }

        // Build a single concise aggregated alert message (combining exhausted + any simultaneous low buckets)
        const exhaustedParts = exhaustedBuckets.map(
            b => `${this.cleanBucketLabel(b.bucketIdentifier)} (${b.windowLabel}): 0% exhausted`,
        );
        const lowParts = lowBuckets.map(
            b => `${this.cleanBucketLabel(b.bucketIdentifier)} (${b.windowLabel}): ${b.remainingPercent}% low`,
        );
        const combinedSummary = [...exhaustedParts, ...lowParts].join(" · ");

        let alertMsg: string;
        if (bestCandidate) {
            const candidateName = bestCandidate.label || bestCandidate.email;
            alertMsg = `Antigravity Account Switcher · Quota Alert (${email}): ${combinedSummary}. Switch to ${candidateName} (${bestCandidate.percent}% available)?`;
        } else {
            alertMsg = `Antigravity Account Switcher · Quota Alert (${email}): ${combinedSummary}.`;
        }

        if (bestCandidate) {
            const candidateName = bestCandidate.label || bestCandidate.email;
            const switchBtn = `Switch Now (${candidateName})`;

            void vscode.window
                .showErrorMessage(
                    alertMsg,
                    switchBtn,
                    "Select Account",
                    "Dismiss",
                )
                .then(selection => {
                    if (selection === switchBtn) {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                            {
                                email: bestCandidate!.email,
                                label: bestCandidate!.label,
                            },
                        );
                    } else if (selection === "Select Account") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                        );
                    }
                });
        } else {
            void vscode.window
                .showErrorMessage(
                    alertMsg,
                    "Add Google Account",
                    "Dismiss",
                )
                .then(selection => {
                    if (selection === "Add Google Account") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.addAccount",
                        );
                    }
                });
        }
    }

    private async handleQuotaExhaustion(
        email: string,
        bucketIdentifier: string,
        bucket: AntigravityQuotaSummaryBucket,
    ): Promise<void> {
        const savedAccounts = getManagedAccounts(this.context);
        const usageSnapshots = getManagedAccountUsageSnapshots(this.context);
        const otherAccounts = savedAccounts.filter(
            acc => acc.email.toLowerCase() !== email.toLowerCase(),
        );

        let bestCandidate: { email: string; label?: string; percent: number } | undefined;
        let maxPercent = -1;
        for (const candidate of otherAccounts) {
            const candidatePercent = getAccountRemainingPercent(
                usageSnapshots[candidate.email.toLowerCase()],
            );
            if (typeof candidatePercent === "number" && candidatePercent > 0) {
                if (candidatePercent > maxPercent) {
                    maxPercent = candidatePercent;
                    bestCandidate = {
                        email: candidate.email,
                        label: candidate.label,
                        percent: candidatePercent,
                    };
                }
            }
        }

        const windowLabel = bucket.window || bucket.description || "current cycle";
        if (bestCandidate) {
            if (this.config.autoRoundRobin) {
                const now = Date.now();
                if (now - this.lastAutoRotationTime > 60000) {
                    this.lastAutoRotationTime = now;
                    await vscode.commands.executeCommand(
                        "boygr.antigravityAccountSwitcher.switchAccount",
                        {
                            email: bestCandidate.email,
                            label: bestCandidate.label,
                        },
                    );
                    const candidateName = bestCandidate.label || bestCandidate.email;
                    void vscode.window.showInformationMessage(
                        `Auto-Round-Robin: Rotated Antigravity account to ${candidateName} (${bestCandidate.percent}% available).`,
                    );
                    if (this.config.enableQuotaAudio !== false && this.onAudioChime) {
                        void this.onAudioChime("warning");
                    }
                    return;
                }
            }
            const candidateName = bestCandidate.label || bestCandidate.email;
            const alertMsg = `Antigravity Rate Limit: ${bucketIdentifier} (${windowLabel}) is exhausted (0%) for ${email}! Switch to ${candidateName} (${bestCandidate.percent}% available)?`;
            const switchBtn = `Switch Now (${candidateName})`;

            void vscode.window
                .showErrorMessage(
                    alertMsg,
                    switchBtn,
                    "Select Account",
                    "Dismiss",
                )
                .then(selection => {
                    if (selection === switchBtn) {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                            {
                                email: bestCandidate!.email,
                                label: bestCandidate!.label,
                            },
                        );
                    } else if (selection === "Select Account") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.switchAccount",
                        );
                    }
                });
        } else {
            void vscode.window
                .showErrorMessage(
                    `Antigravity Rate Limit: ${bucketIdentifier} (${windowLabel}) is exhausted (0% remaining).`,
                    "Add Google Account",
                    "Dismiss",
                )
                .then(selection => {
                    if (selection === "Add Google Account") {
                        void vscode.commands.executeCommand(
                            "boygr.antigravityAccountSwitcher.addAccount",
                        );
                    }
                });
        }
    }

    private scheduleResetAlarm(
        email: string,
        bucketIdentifier: string,
        resetTimeStr: string,
    ): void {
        if (this.config.notifyQuotaReset === false) {
            return;
        }

        const resetMs = new Date(resetTimeStr).getTime();
        if (isNaN(resetMs)) {
            return;
        }

        const diffMs = resetMs - Date.now();
        const alarmKey = `${email.toLowerCase()}:${bucketIdentifier}:${resetTimeStr}`;

        if (this.resetAlarmTimers.has(alarmKey) || diffMs <= 0) {
            return;
        }

        // Delay timer until 2 seconds after reset
        const timerMs = Math.min(diffMs + 2000, 24 * 60 * 60 * 1000);

        const timer = setTimeout(async () => {
            this.resetAlarmTimers.delete(alarmKey);

            if (this.config.notifyQuotaReset === false) {
                return;
            }

            const current = await getAntigravityCurrentAccount().catch(() => undefined);
            const currentEmail = current?.email?.toLowerCase();
            const targetEmail = email.toLowerCase();

            const savedAccounts = getManagedAccounts(this.context);
            const targetAccount = savedAccounts.find(
                a => a.email.toLowerCase() === targetEmail,
            );
            const displayName = targetAccount?.label || targetAccount?.email || email;

            if (this.config.enableQuotaAudio !== false && this.onAudioChime) {
                void this.onAudioChime("restored");
            }

            if (currentEmail !== targetEmail) {
                const switchBtn = `Switch back to ${displayName}`;
                void vscode.window
                    .showInformationMessage(
                        `Antigravity Quota Restored: ${bucketIdentifier} for ${displayName} has reset! Switch back?`,
                        switchBtn,
                        "Dismiss",
                    )
                    .then(selection => {
                        if (selection === switchBtn) {
                            void vscode.commands.executeCommand(
                                "boygr.antigravityAccountSwitcher.switchAccount",
                                {
                                    email: targetAccount ? targetAccount.email : email,
                                    label: targetAccount?.label,
                                },
                            );
                        }
                    });
            } else {
                void vscode.window.showInformationMessage(
                    `Antigravity Quota Restored: ${bucketIdentifier} quota has refreshed.`,
                );
            }
        }, timerMs);

        this.resetAlarmTimers.set(alarmKey, timer);
    }

    public clearDeduplicationCache(): void {
        this.notifiedDeduplicationKeys.clear();
    }

    private sanitizeConfig(config: QuotaMonitorConfig): QuotaMonitorConfig {
        return {
            intervalMinutes:
                typeof config.intervalMinutes === "number" && config.intervalMinutes >= 0
                    ? config.intervalMinutes
                    : 5,
            reminderEnabled: config.reminderEnabled !== false,
            thresholdPercent:
                typeof config.thresholdPercent === "number" && config.thresholdPercent > 0
                    ? Math.min(100, config.thresholdPercent)
                    : 20,
            smartQuotaFallback: config.smartQuotaFallback !== false,
            notifyQuotaReset: config.notifyQuotaReset !== false,
            autoSwitchOnExhaustion: config.autoSwitchOnExhaustion !== false,
            autoRoundRobin: config.autoRoundRobin === true,
            enableQuotaAudio: config.enableQuotaAudio !== false,
            quotaAlertScope:
                config.quotaAlertScope === "gemini" || config.quotaAlertScope === "claude-gpt"
                    ? config.quotaAlertScope
                    : "all",
            autoSwitchTriggerBucket: config.autoSwitchTriggerBucket,
            autoSwitchThresholdPercent: config.autoSwitchThresholdPercent,
            autoSwitchGroupPriority: config.autoSwitchGroupPriority,
        };
    }

    private matchesAlertScope(
        bucket: AntigravityQuotaSummaryBucket & { groupDisplayName?: string },
    ): boolean {
        const scope = this.config.quotaAlertScope || "all";
        if (scope === "all") {
            return true;
        }
        const label = `${bucket.groupDisplayName || ""} ${bucket.displayName || ""} ${bucket.description || ""}`.toLowerCase();
        const isClaudeGpt = /claude|gpt|anthropic|openai/.test(label);
        if (scope === "gemini") {
            return !isClaudeGpt;
        }
        if (scope === "claude-gpt") {
            return isClaudeGpt;
        }
        return true;
    }

    public dispose(): void {
        this.stop();
        this.notifiedDeduplicationKeys.clear();
        for (const timer of this.resetAlarmTimers.values()) {
            clearTimeout(timer);
        }
        this.resetAlarmTimers.clear();
    }
}
