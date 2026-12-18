import * as fs from "fs";
import * as vscode from "vscode";

import {
    dismissPlanNotice,
    getManagedAccounts,
    ManagedAntigravityAccount,
    removeManagedAccount,
    removeManagedAccountQuotaSnapshot,
    saveCurrentAccountMetadata,
    toggleManagedAccountPin,
    updateManagedAccountColorTag,
    updateManagedAccountGroup,
    updateManagedAccountLabel,
    updateManagedAccountPicture,
} from "../antigravity/account-registry";
import { IdeStateService } from "../antigravity/ide-state-service";
import { formatFriendlyErrorMessage, isNetworkError } from "../antigravity/error-utils";

import {
    getManagedAccountUsageSnapshots,
    ManagedAccountUsageSnapshot,
    removeManagedAccountUsageSnapshot,
    saveManagedAccountUsageSnapshot,
} from "../antigravity/quota-summary-store";

import {
    AntigravityCurrentAccount,
    AntigravityQuotaSummarySnapshot,
    getAntigravityCurrentAccount,
    getAntigravityQuotaSummary,
    invalidateBackendSessionCache,
    signOutFromAntigravity,
} from "../antigravity/hub-auth-client";
import { attachDetectedImageQuota } from "../antigravity/image-quota-detector";
import { ChoiceRequest, registerChoiceAsker } from "../antigravity/ui-prompt";
import { BucketBurnRate, recordAndComputeBurnRates } from "../antigravity/burn-rate-service";
import {
    clearWorkspaceBindingsForEmail,
    getActiveWorkspaceBinding,
    setActiveWorkspaceBinding,
    WorkspaceBindingInfo,
} from "../antigravity/workspace-binding-service";
import {
    AntigravityHubStatus,
    inspectAntigravityHub,
} from "../antigravity/hub-detector";
import { QuotaMonitorService } from "../antigravity/quota-monitor-service";
import { syncAntigravityUi } from "../antigravity/ui-sync";
import { AntigravityStatusBarManager } from "../status-bar/status-bar-manager";
import {
    DailyQuotaRecord,
    getAllAccountsQuotaHistory,
    recordUsageSnapshotIfAvailable,
} from "../antigravity/quota-history-store";
import { TokenVaultService } from "../antigravity/token-vault-service";

type ThemePreference =
    | "vscode"
    | "light"
    | "dark"
    | "system";

type LanguagePreference =
    | "auto"
    | "en"
    | "id";

type ProxyMode =
    | "system"
    | "manual"
    | "direct";

interface AccountSwitcherPreferences {
    version: 1;

    theme: ThemePreference;

    language: LanguagePreference;

    hideCurrent: boolean;

    hideSaved: boolean;

    hideRuntime: boolean;

    showCurrent?: boolean;

    showSaved?: boolean;

    showRuntime?: boolean;

    showQuotaAnalytics?: boolean;

    autoRefreshIntervalMinutes: number;

    enableLowQuotaReminder: boolean;

    lowQuotaThresholdPercent: number;

    smartQuotaFallback: boolean;

    autoRoundRobin?: boolean;

    enableQuotaAudio?: boolean;

    enableInstantSwitch?: boolean;

    proxyMode?: ProxyMode;

    proxyUrl?: string;

    proxyStrictSSL?: boolean;

    allowDirectGoogleOAuth?: boolean;

    addAccountMethod?: "ask" | "local" | "oauth";

    autoSwitchTriggerBucket?: "any" | "gemini-5h" | "gemini-weekly" | "claude-gpt";

    quotaAlertScope?: "all" | "gemini" | "claude-gpt";

    autoSwitchThresholdPercent?: number;

    autoSwitchGroupPriority?: string;
}

interface ResolvedAccountSwitcherPreferences
    extends AccountSwitcherPreferences {
    effectiveLanguage: "en" | "id";
}

type WebviewMessage =
    | { type: "dismissPlanNotice"; email?: string }
    | { type: "ready" }
    | { type: "refresh" }
    | { type: "addAccount" }
    | { type: "saveCurrent" }
    | { type: "reauth" }
    | { type: "signout" }
    | {
          type: "switchAccount";
          account: ManagedAntigravityAccount;
      }
    | {
          type: "removeAccount";
          email: string;
          signOutActive?: boolean;
          revokeToken?: boolean;
      }
    | {
          type: "openExternal";
          url: string;
      }
    | {
          type: "updateLabel";
          email: string;
          label: string;
          colorTag?: string;
          group?: string;
          plan?: string;
      }
    | {
          type: "updateColorTag";
          email: string;
          colorTag?: string;
      }
    | {
          type: "updateGroup";
          email: string;
          group?: string;
      }
    | { type: "exportAccounts" }
    | { type: "importAccounts" }
    | { type: "reconnectHub" }
    | { type: "restartBackend" }
    | { type: "exportQuotaAnalytics" }
    | { type: "clearTokenVault" }
    | { type: "choiceResult"; requestId: string; choiceId?: string }
    | {
          type: "togglePin";
          email: string;
      }
    | {
          type: "setWorkspaceBinding";
          email?: string;
      }
    | {
          type: "setAddAccountMethod";
          method: "ask" | "local" | "oauth";
      }
    | {
          type: "saveSettings";
          preferences: {
              theme: ThemePreference;
              language: LanguagePreference;
              showCurrent: boolean;
              showSaved: boolean;
              showRuntime: boolean;
              autoRefreshIntervalMinutes?: number;
              enableLowQuotaReminder?: boolean;
              lowQuotaThresholdPercent?: number;
              smartQuotaFallback?: boolean;
              autoRoundRobin?: boolean;
              enableQuotaAudio?: boolean;
              enableInstantSwitch?: boolean;
              proxyMode?: ProxyMode;
              proxyUrl?: string;
              proxyStrictSSL?: boolean;
              allowDirectGoogleOAuth?: boolean;
              addAccountMethod?: "ask" | "local" | "oauth";
              autoSwitchTriggerBucket?: "any" | "gemini-5h" | "gemini-weekly" | "claude-gpt";
              quotaAlertScope?: "all" | "gemini" | "claude-gpt";
              autoSwitchThresholdPercent?: number;
              autoSwitchGroupPriority?: string;
          };
      };

interface AccountSwitcherSnapshot {
    current?: AntigravityCurrentAccount;

    accounts: ManagedAntigravityAccount[];

    runtime?: AntigravityHubStatus;

    usage?: AntigravityQuotaSummarySnapshot;

    usageSnapshots:
        Record<
            string,
            ManagedAccountUsageSnapshot
        >;

    usageError?: string;

    error?: string;

    networkOffline?: boolean;

    quotaHistory?: Record<string, DailyQuotaRecord[]>;

    vaultedEmails?: string[];

    isVaultSupported?: boolean;

    burnRates?: Record<string, BucketBurnRate>;

    workspaceBinding?: WorkspaceBindingInfo | null;
}

export type AntigravityConnectionState =
    | "connecting"
    | "connected"
    | "disconnected"
    | "not_installed"
    | "offline";

interface AccountSwitcherViewState
    extends AccountSwitcherSnapshot {
    loading: boolean;

    connectionState: AntigravityConnectionState;

    preferences: ResolvedAccountSwitcherPreferences;

    meta: {
        version: string;
        developer: string;
        website: string;
        iconUri: string;
    };
}

const VIEW_ID =
    "boygr.antigravityAccountSwitcher.accountsView";

const PREFERENCES_KEY =
    "boygr.antigravity.ui.v1";

const DEFAULT_PREFERENCES: AccountSwitcherPreferences = {
    version: 1,
    theme: "vscode",
    language: "auto",
    hideCurrent: false,
    hideSaved: false,
    hideRuntime: false,
    showCurrent: true,
    showSaved: true,
    showRuntime: true,
    showQuotaAnalytics: false,
    autoRefreshIntervalMinutes: 5,
    enableLowQuotaReminder: true,
    lowQuotaThresholdPercent: 20,
    smartQuotaFallback: true,
    autoRoundRobin: false,
    enableQuotaAudio: true,
    enableInstantSwitch: true,
    proxyMode: "system",
    proxyUrl: "",
    proxyStrictSSL: true,
};

export class AntigravityAccountWebviewProvider
    implements vscode.WebviewViewProvider, vscode.Disposable
{
    private static currentProvider?: AntigravityAccountWebviewProvider;

    public static async promptSwitchInWebview(
        email: string,
        timeoutSeconds = 10,
    ): Promise<boolean> {
        if (this.currentProvider?.view) {
            await this.currentProvider.view.webview.postMessage({
                type: "promptSwitch",
                email,
                timeoutSeconds,
            });
            return true;
        }
        return false;
    }

    public static async dismissSwitchPromptInWebview(): Promise<void> {
        if (this.currentProvider?.view) {
            await this.currentProvider.view.webview.postMessage({
                type: "dismissSwitchPrompt",
            });
        }
    }

    private view?: vscode.WebviewView;

    private retryTimer?: ReturnType<typeof setTimeout>;

    private retryIndex = 0;

    private isProbing = false;

    private lastVerificationPromptTime = 0;

    private lastVerificationPromptEmail = "";

    private quotaMonitor?: QuotaMonitorService;

    private maybePromptVerificationWindow(email: string, errorMsg: string): void {
        const lower = errorMsg.toLowerCase();
        const isVerif =
            lower.includes("verification") ||
            lower.includes("challenge") ||
            lower.includes("restrict") ||
            lower.includes("qr code");

        if (!isVerif) {
            return;
        }

        const now = Date.now();
        // Cooldown: 5 minutes between prompts for the same email
        if (
            this.lastVerificationPromptEmail === email &&
            now - this.lastVerificationPromptTime < 5 * 60 * 1000
        ) {
            return;
        }

        this.lastVerificationPromptTime = now;
        this.lastVerificationPromptEmail = email;

        void (async () => {
            const action = await vscode.window.showWarningMessage(
                `Google Verification Required for ${email}: Quota access is restricted and the agent may appear stuck until verified. Complete the verification challenge now.`,
                "Verify with Google",
                "Check Status",
                "Later",
            );

            if (action === "Verify with Google") {
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.signIn",
                );
            } else if (action === "Check Status") {
                await this.refresh();
            }
        })();
    }

    private snapshot: AccountSwitcherSnapshot = {
        accounts: [],
        usageSnapshots: {},
    };

    private readonly retryDelaysMs = [
        500,
        1500,
        3000,
        5000,
        8000,
        10000,
        15000,
    ];

    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly statusBarManager?: AntigravityStatusBarManager,
        private readonly tokenVault?: TokenVaultService,
    ) {
        AntigravityAccountWebviewProvider.currentProvider = this;
        this.snapshot = {
            accounts: getManagedAccounts(this.context),
            usageSnapshots: getManagedAccountUsageSnapshots(this.context),
            quotaHistory: getAllAccountsQuotaHistory(this.context, 30),
        };

        const prefs = this.getStoredPreferences();
        this.quotaMonitor = new QuotaMonitorService(
            this.context,
            {
                intervalMinutes: prefs.autoRefreshIntervalMinutes,
                reminderEnabled: prefs.enableLowQuotaReminder,
                thresholdPercent: prefs.lowQuotaThresholdPercent,
                smartQuotaFallback: prefs.smartQuotaFallback,
                autoRoundRobin: prefs.autoRoundRobin,
                enableQuotaAudio: prefs.enableQuotaAudio,
                quotaAlertScope: prefs.quotaAlertScope,
                autoSwitchTriggerBucket: prefs.autoSwitchTriggerBucket,
                autoSwitchThresholdPercent: prefs.autoSwitchThresholdPercent,
                autoSwitchGroupPriority: prefs.autoSwitchGroupPriority,
            },
            async usage => {
                this.snapshot = {
                    ...this.snapshot,
                    usage,
                    usageSnapshots: getManagedAccountUsageSnapshots(this.context),
                    quotaHistory: getAllAccountsQuotaHistory(this.context, 30),
                };
                this.statusBarManager?.update(
                    this.snapshot.current,
                    usage,
                    Boolean(this.snapshot.runtime?.process),
                );
                if (this.view) {
                    await this.postState(false);
                }
            },
        );
        this.quotaMonitor.onAudioChime = async (chime: "restored" | "warning") => {
            if (this.view) {
                await this.view.webview.postMessage({
                    type: "playChime",
                    chime,
                });
            }
        };
        this.context.subscriptions.push(this.quotaMonitor);
    }

    dispose(): void {
        this.cancelRetry();
        this.quotaMonitor?.dispose();
        this.quotaMonitor = undefined;
    }

    private readonly pendingChoices = new Map<string, (id?: string) => void>();

    private async askChoice(request: ChoiceRequest): Promise<string | undefined | null> {
        if (!this.view) {
            await Promise.resolve(vscode.commands.executeCommand(`${VIEW_ID}.focus`)).catch(() => undefined);
            for (let i = 0; i < 20 && !this.view; i += 1) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
        const view = this.view;
        if (!view) {
            return null;
        }
        view.show?.(true);

        const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        return new Promise<string | undefined>(resolve => {
            const finish = (id?: string): void => {
                clearTimeout(timer);
                this.pendingChoices.delete(requestId);
                resolve(id);
            };
            const timer = setTimeout(() => finish(undefined), 5 * 60_000);
            this.pendingChoices.set(requestId, finish);
            void Promise.resolve(view.webview.postMessage({ type: "showChoice", requestId, ...request }))
                .then(ok => {
                    if (!ok) {
                        finish(undefined);
                    }
                });
        });
    }

    resolveWebviewView(
        webviewView: vscode.WebviewView,
    ): void {
        this.view =
            webviewView;

        registerChoiceAsker(request => this.askChoice(request));

        const { webview } =
            webviewView;

        const distMediaUri =
            vscode.Uri.joinPath(
                this.context.extensionUri,
                "dist",
                "assets",
            );

        const sourceMediaUri =
            vscode.Uri.joinPath(
                this.context.extensionUri,
                "assets",
            );

        webview.options = {
            enableScripts: true,

            localResourceRoots: [
                distMediaUri,
                sourceMediaUri,
            ],
        };

        webview.html =
            this.getHtml(webview);

        const messageSubscription =
            webview.onDidReceiveMessage(
                async (message: WebviewMessage) => {
                    try {
                        await this.handleMessage(message);
                    } catch (error) {
                        const text =
                            formatFriendlyErrorMessage(error);

                        vscode.window.showErrorMessage(
                            `Antigravity Account Switcher: ${text}`,
                        );

                        await this.postState(false);
                    }
                },
            );

        const visibilitySubscription =
            webviewView.onDidChangeVisibility(
                () => {
                    if (webviewView.visible) {
                        void this.refresh(true);
                    }
                },
            );

        const disposeSubscription =
            webviewView.onDidDispose(
                () => {
                    this.view =
                        undefined;

                    this.cancelRetry();
                    for (const finish of [...this.pendingChoices.values()]) {
                        finish(undefined);
                    }
                    registerChoiceAsker(undefined);
                    if (pollTimer) {
                        clearInterval(pollTimer);
                    }
                    if (this.staleRetryTimer) {
                        clearTimeout(this.staleRetryTimer);
                        this.staleRetryTimer = undefined;
                    }
                },
            );

        // Poll periodically so account changes made outside this extension
        // (e.g. via Antigravity itself) are reflected without manual refresh.
        const pollSeconds = vscode.workspace
            .getConfiguration("boygr.antigravityAccountSwitcher")
            .get<number>("activeAccountPollSeconds", 30);
        const pollTimer = pollSeconds > 0
            ? setInterval(() => {
                if (webviewView.visible && vscode.window.state.focused && !this.isProbing) {
                    void this.refresh(true);
                }
            }, Math.max(10, pollSeconds) * 1000)
            : undefined;
        const pollSubscription = new vscode.Disposable(() => {
            if (pollTimer) {
                clearInterval(pollTimer);
            }
        });

        let lastWindowFocusRefreshAt = 0;
        const windowStateSubscription =
            vscode.window.onDidChangeWindowState(
                (state) => {
                    if (
                        state.focused &&
                        webviewView.visible &&
                        Date.now() - lastWindowFocusRefreshAt > 3000
                    ) {
                        lastWindowFocusRefreshAt = Date.now();
                        void this.refresh(true);
                    }
                },
            );

        this.context.subscriptions.push(
            messageSubscription,
            visibilitySubscription,
            windowStateSubscription,
            pollSubscription,
            disposeSubscription,
        );
    }

    async openSettings(): Promise<void> {
        if (!this.view) {
            await vscode.commands.executeCommand(
                `${VIEW_ID}.focus`,
            );
        }

        if (!this.view) {
            return;
        }

        await this.view.webview.postMessage({
            type: "openSettings",
        });
    }

    async openQuotaMatrix(): Promise<void> {
        if (!this.view) {
            await vscode.commands.executeCommand(
                `${VIEW_ID}.focus`,
            );
        }

        if (!this.view) {
            return;
        }

        await this.view.webview.postMessage({
            type: "openQuotaMatrix",
        });
    }

    async refresh(background = false): Promise<void> {
        this.resetRetry();
        if (!background) {
            this.quotaMonitor?.clearDeduplicationCache();
        }
        // The backend may have been restarted by an external account switch.
        invalidateBackendSessionCache();
        this.isProbing = true;

        if (!background) {
            await this.postState(true);
        }

        const success =
            await this.loadAndPostState(
                !background,
            );

        if (!success && !background) {
            this.scheduleRetry();
        } else {
            this.isProbing = false;
            await this.postState(false);
        }
    }

    private staleRetries = 0;
    private staleRetryTimer?: ReturnType<typeof setTimeout>;

    private async loadAndPostState(
        keepLoadingOnFailure = false,
    ): Promise<boolean> {
        let accounts =
            getManagedAccounts(
                this.context,
            );

        let current:
            | AntigravityCurrentAccount
            | undefined;

        let runtime:
            | AntigravityHubStatus
            | undefined;

        let usage:
            | AntigravityQuotaSummarySnapshot
            | undefined;

        let usageError:
            | string
            | undefined;

        let usageSnapshots =
            getManagedAccountUsageSnapshots(
                this.context,
            );

        let error:
            | string
            | undefined;

        let networkOffline = false;

        try {
            runtime =
                await inspectAntigravityHub();
        } catch (runtimeError) {
            if (isNetworkError(runtimeError)) {
                networkOffline = true;
            }
            error =
                formatFriendlyErrorMessage(runtimeError);
        }

        try {
            current =
                await getAntigravityCurrentAccount();

            this.staleRetries = 0;
            error =
                undefined;
        } catch (accountError) {
            if (isNetworkError(accountError)) {
                networkOffline = true;
            }
            const rawAccountErr =
                accountError instanceof Error ? accountError.message : String(accountError);
            const isExplicitSignedOut =
                rawAccountErr.includes("does not currently have valid authentication") ||
                rawAccountErr.includes("returned no userStatus") ||
                rawAccountErr.includes("returned no account email");

            if (isExplicitSignedOut) {
                // Backend is alive and explicitly reports no signed-in account.
                this.snapshot.current = undefined;
                this.staleRetries = 0;
                error = undefined;
            } else {
                error =
                    formatFriendlyErrorMessage(accountError);

                // Retain existing active account if already known rather than resetting to disconnected
                if (this.snapshot.current) {
                    current = this.snapshot.current;
                    // Backend may be restarting after an account switch; re-check soon.
                    if (this.staleRetries < 3) {
                        this.staleRetries += 1;
                        if (this.staleRetryTimer) {
                            clearTimeout(this.staleRetryTimer);
                        }
                        this.staleRetryTimer = setTimeout(() => {
                            this.staleRetryTimer = undefined;
                            if (this.view?.visible) {
                                void this.refresh(true);
                            }
                        }, 4000);
                    }
                }
            }
        }

        if (current) {
            this.snapshot.current = current;
            try {
                /*
                 * Official server-defined quota summary.
                 *
                 * No account switching is performed here.
                 */
                usage = await attachDetectedImageQuota(
                    this.context,
                    current.email,
                    await getAntigravityQuotaSummary(true),
                );

                const normalizedCurrentEmail =
                    current.email
                        .trim()
                        .toLowerCase();

                const currentIsManaged =
                    accounts.some(
                        account =>
                            account.email
                                .trim()
                                .toLowerCase() ===
                            normalizedCurrentEmail,
                    );

                /*
                 * Persist only last-known quota information for
                 * accounts explicitly saved by the user.
                 */
                if (currentIsManaged) {
                    await saveManagedAccountUsageSnapshot(
                        this.context,
                        current.email,
                        usage,
                    );

                    await saveCurrentAccountMetadata(
                        this.context,
                        current,
                    );

                    accounts =
                        getManagedAccounts(
                            this.context,
                        );

                    usageSnapshots =
                        getManagedAccountUsageSnapshots(
                            this.context,
                        );
                }

                await recordUsageSnapshotIfAvailable(
                    this.context,
                    current.email,
                    usage,
                );
            } catch (usageReadError) {
                if (isNetworkError(usageReadError)) {
                    networkOffline = true;
                }
                const rawUsageError =
                    usageReadError instanceof Error
                        ? usageReadError.message
                        : String(usageReadError);
                usageError =
                    formatFriendlyErrorMessage(usageReadError);

                if (current?.email) {
                    const normalizedEmail = current.email.trim().toLowerCase();
                    if (usageSnapshots[normalizedEmail]) {
                        usage = usageSnapshots[normalizedEmail];
                        usageError = undefined;
                    }
                }

                if (current?.email && rawUsageError) {
                    this.maybePromptVerificationWindow(current.email, rawUsageError);
                }
            }
        }

        let vaultedEmails: string[] = [];
        if (this.tokenVault) {
            if (current?.email && this.tokenVault.isSupported()) {
                await this.tokenVault
                    .saveActiveCredential(current.email, this.context)
                    .catch(() => false);
            }
            vaultedEmails = await this.tokenVault.getInstantSwitchableEmails().catch(() => []);
        }

        let dbAvatars: Record<string, string> = {};
        if (IdeStateService.isAntigravityIde()) {
            dbAvatars = await IdeStateService.getStoredAvatars(this.context).catch(() => ({}));
        }

        // Sync & resolve missing avatars for all saved accounts
        for (const account of accounts) {
            const emailLower = account.email.trim().toLowerCase();
            if (!account.profilePictureUrl) {
                // 1. Check from Token Vault
                if (this.tokenVault) {
                    const vaultedPic = await this.tokenVault.getAccountPicture(emailLower).catch(() => undefined);
                    if (vaultedPic) {
                        account.profilePictureUrl = vaultedPic;
                        await updateManagedAccountPicture(this.context, emailLower, vaultedPic);
                        continue;
                    }
                }

                // 2. Check from state.vscdb (active or stored)
                if (dbAvatars[emailLower]) {
                    account.profilePictureUrl = dbAvatars[emailLower];
                    await updateManagedAccountPicture(this.context, emailLower, dbAvatars[emailLower]);
                    continue;
                }

                // 3. If this is active account and state.vscdb has __active__
                if (current && current.email.trim().toLowerCase() === emailLower && dbAvatars["__active__"]) {
                    account.profilePictureUrl = dbAvatars["__active__"];
                    await updateManagedAccountPicture(this.context, emailLower, dbAvatars["__active__"]);
                    continue;
                }
            }
        }

        if (current && !current.profilePictureUrl) {
            const emailLower = current.email.trim().toLowerCase();
            const matching = accounts.find(a => a.email.trim().toLowerCase() === emailLower);
            if (matching?.profilePictureUrl) {
                current = {
                    ...current,
                    profilePictureUrl: matching.profilePictureUrl,
                };
            } else if (dbAvatars["__active__"]) {
                current = {
                    ...current,
                    profilePictureUrl: dbAvatars["__active__"],
                };
            } else if (dbAvatars[emailLower]) {
                current = {
                    ...current,
                    profilePictureUrl: dbAvatars[emailLower],
                };
            }
        } else if (current?.email && current.profilePictureUrl) {
            const emailLower = current.email.trim().toLowerCase();
            const matching = accounts.find(a => a.email.trim().toLowerCase() === emailLower);
            if (matching && !matching.profilePictureUrl) {
                matching.profilePictureUrl = current.profilePictureUrl;
                await updateManagedAccountPicture(this.context, emailLower, current.profilePictureUrl);
            }
        }

        let burnRates: Record<string, BucketBurnRate> = {};
        if (current?.email && usage) {
            burnRates = await recordAndComputeBurnRates(this.context, current.email, usage).catch(() => ({}));
        }

        const workspaceBinding = getActiveWorkspaceBinding(this.context);

        this.snapshot = {

            current,
            accounts,
            runtime,
            usage,
            usageSnapshots,
            usageError,
            error,
            networkOffline,
            quotaHistory: getAllAccountsQuotaHistory(this.context, 30),
            vaultedEmails,
            isVaultSupported: this.tokenVault?.isSupported() === true,
            burnRates,
            workspaceBinding,
        };

        this.statusBarManager?.update(
            current,
            usage,
            Boolean(runtime?.process),
        );

        const reachable = Boolean(runtime?.health?.reachable);
        const success =
            !networkOffline && Boolean(current || reachable);

        this.isProbing = false;

        await this.postState(
            false,
        );

        return success;
    }
    private resolveConnectionState(loading: boolean): AntigravityConnectionState {
        if (this.snapshot.current) {
            return "connected";
        }

        const extension = this.snapshot.runtime?.extension;
        if (extension && !extension.installed) {
            return "not_installed";
        }

        const reachable = this.snapshot.runtime?.health?.reachable;
        const hasProcess = Boolean(this.snapshot.runtime?.process);
        const isRetrying =
            Boolean(this.retryTimer) ||
            (this.retryIndex > 0 && this.retryIndex < this.retryDelaysMs.length);

        if (loading || isRetrying) {
            return "connecting";
        }

        // Backend process is running — show "disconnected" (with Sign In button)
        // rather than "offline" which looks more alarming
        if (reachable || hasProcess) {
            return "disconnected";
        }

        return "offline";
    }

    private async postState(
        loading: boolean,
    ): Promise<void> {
        if (!this.view) {
            return;
        }

        const state: AccountSwitcherViewState = {
            loading,
            connectionState: this.resolveConnectionState(loading),
            ...this.snapshot,
            accounts:
                this.snapshot.accounts.length > 0
                    ? this.snapshot.accounts
                    : getManagedAccounts(
                          this.context,
                      ),
            preferences:
                this.getResolvedPreferences(),

            meta: {
                version:
                    String(
                        this.context.extension.packageJSON.version ??
                        "0.4.1",
                    ),

                developer:
                    "Boy Gilang Ramadhan (BoyGR)",

                website:
                    "https://boygr.com",

                iconUri:
                    this.view
                        ? this.view.webview
                              .asWebviewUri(
                                  vscode.Uri.joinPath(
                                      this.context.extensionUri,
                                      "assets",
                                      "icon.png",
                                  ),
                              )
                              .toString()
                        : "",
            },
        };

        await this.view.webview.postMessage({
            type: "state",
            state,
        });
    }

    private async refreshLocalAccounts(): Promise<void> {
        let current = this.snapshot.current;
        if (!current) {
            try {
                current = await getAntigravityCurrentAccount();
            } catch {
                // Ignore transient lookup failure
            }
        }

        let vaultedEmails = this.snapshot.vaultedEmails ?? [];
        if (this.tokenVault) {
            vaultedEmails = await this.tokenVault.getInstantSwitchableEmails().catch(() => vaultedEmails);
        }

        this.snapshot = {
            ...this.snapshot,
            current,
            accounts:
                getManagedAccounts(
                    this.context,
                ),
            usageSnapshots:
                getManagedAccountUsageSnapshots(
                    this.context,
                ),
            quotaHistory: getAllAccountsQuotaHistory(this.context, 30),
            vaultedEmails,
            workspaceBinding: getActiveWorkspaceBinding(this.context),
        };

        await this.postState(
            false,
        );
    }
    private cancelRetry(): void {
        this.isProbing = false;

        if (!this.retryTimer) {
            return;
        }

        clearTimeout(
            this.retryTimer,
        );

        this.retryTimer =
            undefined;
    }

    private resetRetry(): void {
        this.cancelRetry();

        this.retryIndex =
            0;
    }

    private scheduleRetry(): void {
        if (
            this.retryTimer ||
            this.retryIndex >=
                this.retryDelaysMs.length
        ) {
            return;
        }

        const delay =
            this.retryDelaysMs[
                this.retryIndex
            ];

        this.retryIndex += 1;

        this.retryTimer =
            setTimeout(
                () => {
                    this.retryTimer =
                        undefined;

                    void this.retry();
                },
                delay,
            );
    }

    private async retry(): Promise<void> {
        const hasMoreRetries =
            this.retryIndex <
            this.retryDelaysMs.length;

        const success =
            await this.loadAndPostState(
                hasMoreRetries,
            );

        if (success) {
            this.cancelRetry();
            await this.postState(false);
            return;
        }

        if (hasMoreRetries) {
            this.scheduleRetry();
        } else {
            this.isProbing = false;
            await this.postState(false);
        }
    }

    private async handleMessage(
        message: WebviewMessage,
    ): Promise<void> {
        switch (message.type) {
            case "dismissPlanNotice":
                if (message.email) {
                    await dismissPlanNotice(this.context, message.email);
                    await this.refreshLocalAccounts();
                }
                return;

            case "ready":
                void this.refresh(false);
                return;

            case "refresh":
                await this.refresh(false);
                return;

            case "addAccount":
                await this.executeAndRefresh(
                    "boygr.antigravityAccountSwitcher.addAccount",
                    { skipConfirm: true },
                );
                return;

            case "saveCurrent":
                await this.executeAndRefresh(
                    "boygr.antigravityAccountSwitcher.saveCurrentAccount",
                );
                return;

            case "reauth":
                await this.executeAndRefresh(
                    "boygr.antigravityAccountSwitcher.reAuth",
                    { skipConfirm: true },
                );
                return;

            case "signout":
                await this.executeAndRefresh(
                    "boygr.antigravityAccountSwitcher.signOut",
                    { skipConfirm: true },
                );
                return;

            case "switchAccount":
                await this.executeAndRefresh(
                    "boygr.antigravityAccountSwitcher.switchAccount",
                    { ...message.account, skipConfirm: true },
                );
                return;

            case "removeAccount": {
                const targetLower = message.email.trim().toLowerCase();
                const currentEmail = this.snapshot.current?.email?.trim().toLowerCase();
                const isRemovingActive = Boolean(currentEmail && targetLower && currentEmail === targetLower);

                if (isRemovingActive && !message.signOutActive) {
                    vscode.window.showWarningMessage(
                        "Cannot remove the currently active account without signing out first.",
                    );
                    return;
                }

                if (isRemovingActive && message.signOutActive) {
                    await signOutFromAntigravity().catch(() => undefined);
                    await syncAntigravityUi().catch(() => undefined);
                    this.snapshot = {
                        ...this.snapshot,
                        current: undefined,
                        usage: undefined,
                        usageError: undefined,
                    };
                }

                if (this.tokenVault) {
                    await this.tokenVault
                        .revokeAndRemoveCredential(message.email, message.revokeToken !== false)
                        .catch(() => undefined);
                }

                await removeManagedAccount(
                    this.context,
                    message.email,
                );

                await removeManagedAccountUsageSnapshot(
                    this.context,
                    message.email,
                );

                /*
                 * Remove the superseded M7.3A.1 per-model
                 * snapshot too.
                 */
                await removeManagedAccountQuotaSnapshot(
                    this.context,
                    message.email,
                );

                await clearWorkspaceBindingsForEmail(
                    this.context,
                    message.email,
                );

                if (isRemovingActive) {
                    await this.refresh(false);
                } else {
                    await this.refreshLocalAccounts();
                }
                return;
            }

            case "openExternal": {
                const uri =
                    vscode.Uri.parse(
                        message.url,
                    );

                if (
                    uri.scheme !== "https" ||
                    uri.authority.toLowerCase() !==
                        "boygr.com"
                ) {
                    throw new Error(
                        "External URL is not allowed.",
                    );
                }

                await vscode.env.openExternal(
                    uri,
                );

                return;
            }

            case "updateLabel":
                await updateManagedAccountLabel(
                    this.context,
                    message.email,
                    message.label,
                    message.colorTag,
                    message.group,
                );

                await this.refreshLocalAccounts();
                return;

            case "updateColorTag":
                await updateManagedAccountColorTag(
                    this.context,
                    message.email,
                    message.colorTag,
                );

                await this.refreshLocalAccounts();
                return;

            case "updateGroup":
                await updateManagedAccountGroup(
                    this.context,
                    message.email,
                    message.group,
                );

                await this.refreshLocalAccounts();
                return;

            case "choiceResult":
                this.pendingChoices.get(message.requestId)?.(message.choiceId);
                return;

            case "clearTokenVault":
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.clearTokenVault",
                    { skipConfirm: true },
                );
                await this.refresh(false);
                return;

            case "togglePin":
                await toggleManagedAccountPin(
                    this.context,
                    message.email,
                );
                await this.refreshLocalAccounts();
                return;

            case "setWorkspaceBinding":
                await setActiveWorkspaceBinding(
                    this.context,
                    message.email,
                );
                await this.refreshLocalAccounts();
                return;

            case "setAddAccountMethod": {
                const method = ["ask", "local", "oauth"].includes(message.method)
                    ? message.method
                    : "ask";
                const currentPrefs = this.getStoredPreferences();
                await this.savePreferences({
                    ...currentPrefs,
                    showCurrent: currentPrefs.showCurrent ?? !currentPrefs.hideCurrent,
                    showSaved: currentPrefs.showSaved ?? !currentPrefs.hideSaved,
                    showRuntime: currentPrefs.showRuntime ?? !currentPrefs.hideRuntime,
                    addAccountMethod: method,
                    allowDirectGoogleOAuth: method === "oauth" ? true : currentPrefs.allowDirectGoogleOAuth,
                });
                await this.postState(false);
                return;
            }

            case "saveSettings":
                await this.savePreferences(
                    message.preferences,
                );

                await this.postState(false);
                return;

            case "exportAccounts":
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.exportAccounts",
                );
                return;

            case "exportQuotaAnalytics":
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.exportQuotaAnalytics",
                );
                return;

            case "importAccounts":
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.importAccounts",
                );
                await this.refreshLocalAccounts();
                return;

            case "reconnectHub":
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.reconnectHub",
                );
                await this.refresh();
                return;

            case "restartBackend":
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.restartBackend",
                );
                await this.refresh();
                return;
        }
    }

    private async executeAndRefresh(
        command: string,
        ...args: unknown[]
    ): Promise<void> {
        try {
            await vscode.commands.executeCommand(
                command,
                ...args,
            );
        } finally {
            try {
                await syncAntigravityUi();
            } catch {
                // Ignore sync failures
            }
            try {
                await this.refresh();
            } catch {
                // Ignore refresh failures
            }
        }
    }

    private async tryGetCurrentAccount():
        Promise<
            AntigravityCurrentAccount |
            undefined
        >
    {
        try {
            return await getAntigravityCurrentAccount();
        } catch {
            return undefined;
        }
    }

    private getStoredPreferences():
        AccountSwitcherPreferences
    {
        const stored =
            this.context.globalState.get<unknown>(
                PREFERENCES_KEY,
            );

        return this.normalizePreferences(
            stored,
        );
    }

    private normalizePreferences(
        value: unknown,
    ): AccountSwitcherPreferences {
        if (
            !value ||
            typeof value !== "object"
        ) {
            return {
                ...DEFAULT_PREFERENCES,
            };
        }

        const input =
            value as Partial<AccountSwitcherPreferences>;

        const allowedThemes:
            ThemePreference[] = [
                "vscode",
                "light",
                "dark",
                "system",
            ];

        const allowedLanguages:
            LanguagePreference[] = [
                "auto",
                "en",
                "id",
            ];

        const theme =
            allowedThemes.includes(
                input.theme as ThemePreference,
            )
                ? input.theme as ThemePreference
                : DEFAULT_PREFERENCES.theme;

        const language =
            allowedLanguages.includes(
                input.language as LanguagePreference,
            )
                ? input.language as LanguagePreference
                : DEFAULT_PREFERENCES.language;

        const autoRefreshIntervalMinutes =
            typeof input.autoRefreshIntervalMinutes === "number" &&
            input.autoRefreshIntervalMinutes >= 0
                ? input.autoRefreshIntervalMinutes
                : DEFAULT_PREFERENCES.autoRefreshIntervalMinutes;

        const enableLowQuotaReminder =
            typeof input.enableLowQuotaReminder === "boolean"
                ? input.enableLowQuotaReminder
                : DEFAULT_PREFERENCES.enableLowQuotaReminder;

        const lowQuotaThresholdPercent =
            typeof input.lowQuotaThresholdPercent === "number" &&
            input.lowQuotaThresholdPercent > 0
                ? input.lowQuotaThresholdPercent
                : DEFAULT_PREFERENCES.lowQuotaThresholdPercent;

        const smartQuotaFallback =
            typeof input.smartQuotaFallback === "boolean"
                ? input.smartQuotaFallback
                : DEFAULT_PREFERENCES.smartQuotaFallback;

        const autoRoundRobin =
            typeof input.autoRoundRobin === "boolean"
                ? input.autoRoundRobin
                : DEFAULT_PREFERENCES.autoRoundRobin;

        const enableQuotaAudio =
            typeof input.enableQuotaAudio === "boolean"
                ? input.enableQuotaAudio
                : DEFAULT_PREFERENCES.enableQuotaAudio;

        const enableInstantSwitch =
            typeof input.enableInstantSwitch === "boolean"
                ? input.enableInstantSwitch
                : DEFAULT_PREFERENCES.enableInstantSwitch;

        const hideCurrent =
            typeof input.hideCurrent === "boolean"
                ? input.hideCurrent
                : (typeof input.showCurrent === "boolean" ? !input.showCurrent : false);

        const hideSaved =
            typeof input.hideSaved === "boolean"
                ? input.hideSaved
                : (typeof input.showSaved === "boolean" ? !input.showSaved : false);

        const hideRuntime =
            typeof input.hideRuntime === "boolean"
                ? input.hideRuntime
                : (typeof input.showRuntime === "boolean" ? !input.showRuntime : false);

        const showQuotaAnalytics =
            typeof input.showQuotaAnalytics === "boolean"
                ? input.showQuotaAnalytics
                : false;

        const proxyMode =
            ["system", "manual", "direct"].includes(input.proxyMode as string)
                ? (input.proxyMode as ProxyMode)
                : (DEFAULT_PREFERENCES.proxyMode ?? "system");

        const proxyUrl =
            typeof input.proxyUrl === "string"
                ? input.proxyUrl.trim()
                : (DEFAULT_PREFERENCES.proxyUrl ?? "");

        const proxyStrictSSL =
            typeof input.proxyStrictSSL === "boolean"
                ? input.proxyStrictSSL
                : (DEFAULT_PREFERENCES.proxyStrictSSL ?? true);

        const allowDirectGoogleOAuth =
            typeof input.allowDirectGoogleOAuth === "boolean"
                ? input.allowDirectGoogleOAuth
                : false;

        const addAccountMethod =
            ["ask", "local", "oauth"].includes(input.addAccountMethod as string)
                ? (input.addAccountMethod as "ask" | "local" | "oauth")
                : "ask";

        const autoSwitchTriggerBucket =
            ["any", "gemini-5h", "gemini-weekly", "claude-gpt"].includes(input.autoSwitchTriggerBucket as string)
                ? (input.autoSwitchTriggerBucket as "any" | "gemini-5h" | "gemini-weekly" | "claude-gpt")
                : "any";

        const quotaAlertScope =
            ["all", "gemini", "claude-gpt"].includes(input.quotaAlertScope as string)
                ? (input.quotaAlertScope as "all" | "gemini" | "claude-gpt")
                : "all";

        const autoSwitchThresholdPercent =
            typeof input.autoSwitchThresholdPercent === "number" &&
            input.autoSwitchThresholdPercent >= 0 &&
            input.autoSwitchThresholdPercent <= 30
                ? input.autoSwitchThresholdPercent
                : 0;

        const autoSwitchGroupPriority =
            typeof input.autoSwitchGroupPriority === "string"
                ? input.autoSwitchGroupPriority.trim()
                : "";

        return {
            version: 1,
            theme,
            language,
            hideCurrent,
            hideSaved,
            hideRuntime,
            showCurrent: !hideCurrent,
            showSaved: !hideSaved,
            showRuntime: !hideRuntime,
            showQuotaAnalytics,
            autoRefreshIntervalMinutes,
            enableLowQuotaReminder,
            lowQuotaThresholdPercent,
            smartQuotaFallback,
            autoRoundRobin,
            enableQuotaAudio,
            enableInstantSwitch,
            proxyMode,
            proxyUrl,
            proxyStrictSSL,
            allowDirectGoogleOAuth,
            addAccountMethod,
            autoSwitchTriggerBucket,
            quotaAlertScope,
            autoSwitchThresholdPercent,
            autoSwitchGroupPriority,
        };
    }

    private getResolvedPreferences():
        ResolvedAccountSwitcherPreferences
    {
        const preferences =
            this.getStoredPreferences();

        let effectiveLanguage:
            "en" | "id";

        if (preferences.language === "id") {
            effectiveLanguage =
                "id";
        } else if (preferences.language === "en") {
            effectiveLanguage =
                "en";
        } else {
            effectiveLanguage =
                vscode.env.language
                    .toLowerCase()
                    .startsWith("id")
                    ? "id"
                    : "en";
        }

        return {
            ...preferences,
            effectiveLanguage,
        };
    }

    private async savePreferences(
        input: {
            theme: ThemePreference;
            language: LanguagePreference;
            hideCurrent?: boolean;
            hideSaved?: boolean;
            hideRuntime?: boolean;
            showCurrent?: boolean;
            showSaved?: boolean;
            showRuntime?: boolean;
            showQuotaAnalytics?: boolean;
            autoRefreshIntervalMinutes?: number;
            enableLowQuotaReminder?: boolean;
            lowQuotaThresholdPercent?: number;
            smartQuotaFallback?: boolean;
            autoRoundRobin?: boolean;
            enableQuotaAudio?: boolean;
            enableInstantSwitch?: boolean;
            proxyMode?: ProxyMode;
            proxyUrl?: string;
            proxyStrictSSL?: boolean;
            allowDirectGoogleOAuth?: boolean;
            addAccountMethod?: "ask" | "local" | "oauth";
            autoSwitchTriggerBucket?: "any" | "gemini-5h" | "gemini-weekly" | "claude-gpt";
            quotaAlertScope?: "all" | "gemini" | "claude-gpt";
            autoSwitchThresholdPercent?: number;
            autoSwitchGroupPriority?: string;
        },
    ): Promise<void> {
        const preferences =
            this.normalizePreferences({
                version: 1,
                ...input,
            });

        await this.context.globalState.update(
            PREFERENCES_KEY,
            preferences,
        );

        this.quotaMonitor?.updateConfig({
            intervalMinutes: preferences.autoRefreshIntervalMinutes,
            reminderEnabled: preferences.enableLowQuotaReminder,
            thresholdPercent: preferences.lowQuotaThresholdPercent,
            smartQuotaFallback: preferences.smartQuotaFallback,
            autoRoundRobin: preferences.autoRoundRobin,
            enableQuotaAudio: preferences.enableQuotaAudio,
            autoSwitchTriggerBucket: preferences.autoSwitchTriggerBucket,
            quotaAlertScope: preferences.quotaAlertScope,
            autoSwitchThresholdPercent: preferences.autoSwitchThresholdPercent,
            autoSwitchGroupPriority: preferences.autoSwitchGroupPriority,
        });

        const config = vscode.workspace.getConfiguration("boygr.antigravityAccountSwitcher");
        await config.update("enableInstantSwitch", preferences.enableInstantSwitch, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        await config.update("allowDirectGoogleOAuth", preferences.allowDirectGoogleOAuth, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        await config.update("addAccountMethod", preferences.addAccountMethod, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        await config.update("autoSwitchTriggerBucket", preferences.autoSwitchTriggerBucket, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        await config.update("quotaAlertScope", preferences.quotaAlertScope, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        await config.update("autoSwitchThresholdPercent", preferences.autoSwitchThresholdPercent, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        await config.update("autoSwitchGroupPriority", preferences.autoSwitchGroupPriority, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        if (typeof preferences.showQuotaAnalytics === "boolean") {
            await config.update("showQuotaAnalytics", preferences.showQuotaAnalytics, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        }
        if (preferences.proxyMode) {
            await config.update("proxyMode", preferences.proxyMode, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        }
        if (typeof preferences.proxyUrl === "string") {
            await config.update("proxyUrl", preferences.proxyUrl, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        }
        if (typeof preferences.proxyStrictSSL === "boolean") {
            await config.update("proxyStrictSSL", preferences.proxyStrictSSL, vscode.ConfigurationTarget.Global).then(undefined, () => undefined);
        }
    }

    private getHtml(
        webview: vscode.Webview,
    ): string {
        const nonce =
            getNonce();

        const distJsPath =
            vscode.Uri.joinPath(
                this.context.extensionUri,
                "dist",
                "assets",
                "account-switcher.js",
            ).fsPath;

        const mediaBaseUri =
            fs.existsSync(distJsPath)
                ? vscode.Uri.joinPath(
                    this.context.extensionUri,
                    "dist",
                    "assets",
                )
                : vscode.Uri.joinPath(
                    this.context.extensionUri,
                    "assets",
                );

        const cssUri =
            webview.asWebviewUri(
                vscode.Uri.joinPath(
                    mediaBaseUri,
                    "account-switcher.css",
                ),
            );

        const scriptUri =
            webview.asWebviewUri(
                vscode.Uri.joinPath(
                    mediaBaseUri,
                    "account-switcher.js",
                ),
            );

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0"
    >

    <meta
        http-equiv="Content-Security-Policy"
        content="
            default-src 'none';
            img-src ${webview.cspSource} https://*.googleusercontent.com https://googleusercontent.com https://*.ggpht.com https://*.gstatic.com https://*.google.com data:;
            style-src ${webview.cspSource};
            script-src 'nonce-${nonce}';
        "
    >

    <link
        rel="stylesheet"
        href="${cssUri}"
    >

    <title>
        Antigravity Account Switcher
    </title>
</head>

<body>
    <main
        id="app"
    ></main>

    <script
        nonce="${nonce}"
        src="${scriptUri}"
    ></script>
</body>
</html>`;
    }
}

export function registerAntigravityAccountWebview(
    context: vscode.ExtensionContext,
    statusBarManager?: AntigravityStatusBarManager,
    tokenVault?: TokenVaultService,
): AntigravityAccountWebviewProvider {
    const provider =
        new AntigravityAccountWebviewProvider(
            context,
            statusBarManager,
            tokenVault,
        );

    const registration =
        vscode.window.registerWebviewViewProvider(
            VIEW_ID,
            provider,
            {
                webviewOptions: {
                    retainContextWhenHidden:
                        true,
                },
            },
        );

    const settingsCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.openSettings",
            async () => {
                await provider.openSettings();
            },
        );

    const matrixCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.openQuotaMatrix",
            async () => {
                await provider.openQuotaMatrix();
            },
        );

    context.subscriptions.push(
        provider,
        registration,
        settingsCommand,
        matrixCommand,
    );

    void provider.refresh();

    return provider;
}

function getNonce(): string {
    const chars =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

    let value =
        "";

    for (
        let index = 0;
        index < 32;
        index += 1
    ) {
        value +=
            chars.charAt(
                Math.floor(
                    Math.random() *
                    chars.length,
                ),
            );
    }

    return value;
}