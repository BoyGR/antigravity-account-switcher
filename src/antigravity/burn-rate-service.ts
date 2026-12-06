import * as vscode from "vscode";
import { AntigravityQuotaSummarySnapshot } from "./hub-auth-client";

const BURN_RATE_SAMPLES_KEY = "boygr.antigravityAccountSwitcher.burnRateSamples.v1";

interface QuotaSample {
    ts: number;
    frac: number;
}

export interface BucketBurnRate {
    ratePerHourPercent: number;
    estimatedMinutesLeft: number;
    label: string;
}

type SampleStore = Record<string, QuotaSample[]>;

const MAX_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours rolling window
const MIN_ELAPSED_MS = 2 * 60 * 1000; // at least 2 minutes between samples
const MAX_SAMPLES_PER_BUCKET = 12;

function formatDurationShort(totalMinutes: number): string {
    if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
        return "<1m";
    }
    const mins = Math.round(totalMinutes);
    if (mins < 60) {
        return `${mins}m`;
    }
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours < 24) {
        return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
    }
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

/**
 * Records fresh quota samples for the active account and computes burn-rate &
 * time-to-empty estimates per bucketId.
 */
export async function recordAndComputeBurnRates(
    context: vscode.ExtensionContext,
    email: string,
    snapshot: AntigravityQuotaSummarySnapshot,
): Promise<Record<string, BucketBurnRate>> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
        return {};
    }

    const now = Date.now();
    const store: SampleStore = {
        ...(context.globalState.get<SampleStore>(BURN_RATE_SAMPLES_KEY) || {}),
    };

    const result: Record<string, BucketBurnRate> = {};
    const buckets = snapshot.groups.flatMap(g => g.buckets);

    for (const bucket of buckets) {
        if (
            !bucket ||
            bucket.disabled ||
            typeof bucket.remainingFraction !== "number" ||
            !Number.isFinite(bucket.remainingFraction)
        ) {
            continue;
        }
        const rawWin = String(bucket.window || "").toLowerCase();
        if (rawWin !== "5h" && rawWin !== "weekly") {
            continue;
        }

        const bucketId = bucket.bucketId || `${bucket.groupDisplayName || "g"}:${rawWin}`;
        const key = `${normalizedEmail}::${bucketId}`;
        const existing = Array.isArray(store[key]) ? store[key] : [];

        // Keep only recent samples within 2h and reset series if quota replenished upward
        let filtered = existing.filter(s => now - s.ts <= MAX_WINDOW_MS);
        const last = filtered[filtered.length - 1];
        if (last && bucket.remainingFraction > last.frac + 0.02) {
            // Quota reset occurred; start fresh sample window
            filtered = [];
        }

        // Append new sample if at least 60s since last sample or fraction changed
        if (!last || now - last.ts >= 60_000 || Math.abs(bucket.remainingFraction - last.frac) >= 0.002) {
            filtered.push({ ts: now, frac: bucket.remainingFraction });
            if (filtered.length > MAX_SAMPLES_PER_BUCKET) {
                filtered = filtered.slice(filtered.length - MAX_SAMPLES_PER_BUCKET);
            }
        }
        store[key] = filtered;

        // Compute burn rate from oldest to newest sample in window
        if (filtered.length >= 2 && bucket.remainingFraction > 0) {
            const first = filtered[0];
            const latest = filtered[filtered.length - 1];
            const elapsedMs = latest.ts - first.ts;
            const dropFrac = first.frac - latest.frac;

            if (elapsedMs >= MIN_ELAPSED_MS && dropFrac >= 0.005) {
                const dropPerMs = dropFrac / elapsedMs;
                const ratePerHourPercent = Math.round(dropPerMs * 3600 * 1000 * 1000) / 10; // 1 decimal
                const estMsLeft = latest.frac / dropPerMs;
                const estimatedMinutesLeft = estMsLeft / 60_000;

                if (ratePerHourPercent >= 0.2 && estimatedMinutesLeft <= 7 * 24 * 60) {
                    result[bucketId] = {
                        ratePerHourPercent,
                        estimatedMinutesLeft,
                        label: `−${ratePerHourPercent}%/h · ~${formatDurationShort(estimatedMinutesLeft)} left`,
                    };
                }
            }
        }
    }

    await context.globalState.update(BURN_RATE_SAMPLES_KEY, store);
    return result;
}
