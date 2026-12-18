import * as vscode from "vscode";

import {
    switchAntigravityAccount,
} from "../antigravity/account-switcher";
import { getManagedAccounts } from "../antigravity/account-registry";
import { getManagedAccountUsageSnapshots } from "../antigravity/quota-summary-store";
import { getActiveWorkspaceBinding } from "../antigravity/workspace-binding-service";
import { getAntigravityCurrentAccount } from "../antigravity/hub-auth-client";
import { syncAntigravityUi } from "../antigravity/ui-sync";
import { TokenVaultService } from "../antigravity/token-vault-service";
import { Logger } from "../antigravity/logger";

export const SWITCH_ACCOUNT_COMMAND_ID =
    "boygr.antigravityAccountSwitcher.switchAccount";

export interface SwitchAccountCommandArgument {
    email: string;
    label?: string;
    skipConfirm?: boolean;
}

function getDisplayName(
    argument: SwitchAccountCommandArgument,
): string {
    const label = argument.label?.trim();

    if (label) {
        return `${argument.email} (${label})`;
    }

    return argument.email;
}

export function registerSwitchAccountCommand(
    context: vscode.ExtensionContext,
    tokenVault?: TokenVaultService,
): void {
    const disposable =
        vscode.commands.registerCommand(
            SWITCH_ACCOUNT_COMMAND_ID,
            async (
                argument?: SwitchAccountCommandArgument,
            ) => {
                try {
                    let targetAccount = argument;

                    if (
                        !targetAccount ||
                        typeof targetAccount.email !== "string" ||
                        !targetAccount.email.trim()
                    ) {
                        const savedAccounts = getManagedAccounts(context);
                        if (savedAccounts.length === 0) {
                            vscode.window.showInformationMessage(
                                "No saved Antigravity accounts found. Use 'Add / Switch Google Account' first.",
                            );
                            return;
                        }

                        const currentAccount = await getAntigravityCurrentAccount().catch(() => undefined);
                        const snapshots = getManagedAccountUsageSnapshots(context);
                        const wsBinding = getActiveWorkspaceBinding(context);
                        const items = await Promise.all(savedAccounts.map(async account => {
                            const norm = account.email.toLowerCase();
                            const isCurrent =
                                currentAccount?.email?.toLowerCase() === norm;
                            const isBound = wsBinding?.boundEmail === norm;
                            const isVaulted = tokenVault
                                ? await tokenVault.hasCredential(account.email).catch(() => false)
                                : false;

                            const snap = snapshots[norm];
                            const geminiGroup = snap?.groups?.find(g => String(g.displayName || "").toLowerCase().includes("gemini"));
                            const claudeGroup = snap?.groups?.find(g => /claude|gpt/i.test(String(g.displayName || "")));
                            const gW = geminiGroup?.buckets?.find(b => String(b.window || "").toLowerCase() === "weekly")?.remainingFraction;
                            const g5 = geminiGroup?.buckets?.find(b => String(b.window || "").toLowerCase() === "5h")?.remainingFraction;
                            const cW = claudeGroup?.buckets?.find(b => String(b.window || "").toLowerCase() === "weekly")?.remainingFraction;

                            const quotaParts: string[] = [];
                            if (typeof gW === "number" || typeof g5 === "number") {
                                const wStr = typeof gW === "number" ? `W ${Math.round(gW * 100)}%` : "";
                                const hStr = typeof g5 === "number" ? `5h ${Math.round(g5 * 100)}%` : "";
                                quotaParts.push(`Gemini ${[wStr, hStr].filter(Boolean).join(" · ")}`);
                            }
                            if (typeof cW === "number") {
                                quotaParts.push(`Claude+GPT ${Math.round(cW * 100)}%`);
                            }

                            const prefix = account.pinned ? "$(pinned) " : "";
                            return {
                                label: `${prefix}${account.label ? `${account.label} (${account.email})` : account.email}`,
                                description: [
                                    isCurrent ? "$(check) Active" : undefined,
                                    isBound ? "$(folder) Workspace" : undefined,
                                    isVaulted ? "$(key) Instant" : undefined,
                                    account.group ? `[${account.group}]` : undefined,
                                ].filter(Boolean).join(" · ") || undefined,
                                detail: quotaParts.length > 0 ? quotaParts.join("   |   ") : undefined,
                                account: {
                                    email: account.email,
                                    label: account.label,
                                },
                            };
                        }));

                        const selected = await vscode.window.showQuickPick(items, {
                            placeHolder: "Quick Switch Antigravity Account (Ctrl+Alt+S)",
                            matchOnDescription: true,
                            matchOnDetail: true,
                        });

                        if (!selected) {
                            return;
                        }

                        targetAccount = selected.account;
                    }

                    const targetEmail =
                        targetAccount.email.trim();

                    const displayName =
                        getDisplayName({
                            ...targetAccount,
                            email: targetEmail,
                        });

                    const config = vscode.workspace.getConfiguration("boygr.antigravityAccountSwitcher");
                    const enableInstantSwitch = config.get<boolean>("enableInstantSwitch", true);

                    const isVaulted = tokenVault
                        ? await tokenVault.hasCredential(targetEmail).catch(() => false)
                        : false;

                    const canInstantSwitch =
                        isVaulted &&
                        enableInstantSwitch &&
                        tokenVault?.isSupported() === true;

                    // If NOT instant switch and not already confirmed in-webview, inform user that official browser chooser will open
                    if (!canInstantSwitch && !argument?.skipConfirm) {
                        const confirmation =
                            await vscode.window.showWarningMessage(
                                `Switch Antigravity account to ${displayName}?`,
                                {
                                    modal: true,
                                    detail:
                                        "Antigravity's official Google account chooser will open. " +
                                        `Select ${targetEmail} to complete the switch. ` +
                                        "Once verified, future switches to this account will be instant without browser login.",
                                },
                                "Switch Account",
                            );

                        if (confirmation !== "Switch Account") {
                            return;
                        }
                    }

                    Logger.info(`Switching account to: ${displayName} (canInstantSwitch: ${canInstantSwitch})`);

                    const result = await vscode.window.withProgress(
                        {
                            location: vscode.ProgressLocation.Notification,
                            title: canInstantSwitch
                                ? `Antigravity Account Switcher: Switching to ${displayName} instantly...`
                                : `Antigravity Account Switcher: Switching to ${displayName}...`,
                            cancellable: false,
                        },
                        async () => {
                            return await switchAntigravityAccount(
                                targetEmail,
                                {
                                    tokenVault,
                                    enableInstantSwitch,
                                    extensionContext: context,
                                    skipConfirm: argument?.skipConfirm === true,
                                },
                            );
                        },
                    );

                    if (!result.verified && !result.changed && !result.swappedInstantly) {
                        // User cancelled the IDE switch confirmation; nothing to report.
                        Logger.info(`Account switch to ${targetEmail} was cancelled.`);
                        return;
                    }

                    if (!result.verified) {
                        Logger.error(`Account switch to ${targetEmail} could not be verified.`);
                        throw new Error(
                            `The account switch to ${targetEmail} could not be verified.`,
                        );
                    }

                    Logger.info(`Account switch verified. Syncing UI... (changed: ${result.changed}, swappedInstantly: ${result.swappedInstantly})`);
                    const syncResult = await syncAntigravityUi();

                    let alreadyActiveInIde = false;
                    if (result.requiresReload) {
                        try {
                            const liveAccount = await getAntigravityCurrentAccount();
                            if (liveAccount?.email?.trim().toLowerCase() === targetEmail.toLowerCase()) {
                                alreadyActiveInIde = true;
                            }
                        } catch {
                            // Fall back to reload prompt
                        }
                    }

                    if (!result.changed) {
                        vscode.window.showInformationMessage(
                            `Antigravity Account Switcher: ${displayName} is already the active account.`,
                        );
                    } else if (result.requiresReload && !alreadyActiveInIde) {
                        const choice =
                            await vscode.window.showInformationMessage(
                                `Antigravity Account Switcher: Switched to ${displayName}. Reload window now to activate the account?`,
                                "Reload Window",
                                "Later",
                            );

                        if (choice === "Reload Window") {
                            await vscode.commands.executeCommand(
                                "workbench.action.reloadWindow",
                            );
                        }
                    } else if (result.swappedInstantly || alreadyActiveInIde) {
                        void vscode.window.withProgress(
                            {
                                location: vscode.ProgressLocation.Notification,
                                title: `Antigravity Account Switcher: Switched to ${displayName} instantly.`,
                                cancellable: false,
                            },
                            async () => {
                                await new Promise(resolve => setTimeout(resolve, 3500));
                            },
                        );
                    } else if (syncResult.syncedOfficialPanel) {
                        vscode.window.showInformationMessage(
                            `Antigravity switched to ${displayName}. Saved to Token Vault for instant switching.`,
                        );
                    } else {
                        const choice =
                            await vscode.window.showInformationMessage(
                                `Antigravity switched to ${displayName}. Reload window to update the official Antigravity panel?`,
                                "Reload Window",
                                "Later",
                            );

                        if (choice === "Reload Window") {
                            await vscode.commands.executeCommand(
                                "workbench.action.reloadWindow",
                            );
                        }
                    }
                } catch (error) {
                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    Logger.error(`Error during account switch: ${message}`, error);

                    vscode.window.showErrorMessage(
                        `Antigravity Account Switcher: ${message}`,
                    );

                    try {
                        await syncAntigravityUi();
                    } catch {
                        // Safely ignore secondary sync issues on failure path
                    }
                }
            },
        );

    context.subscriptions.push(disposable);
}
