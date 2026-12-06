import * as vscode from "vscode";

import { registerAccountContextCommands } from "./commands/account-context";

import { registerAddAccountCommand } from "./commands/add-account";
import { diagnoseAntigravity } from "./commands/diagnose";
import { registerAuthStatusCommand } from "./commands/auth-status";
import { registerCurrentAccountCommand } from "./commands/current-account";
import { registerInspectBridgeCommand } from "./commands/inspect-bridge";
import { registerManageAccountsCommand } from "./commands/manage-accounts";
import { registerReAuthCommand } from "./commands/re-auth";
import { registerSaveCurrentAccountCommand } from "./commands/save-current-account";
import { registerSignInCommand } from "./commands/sign-in";
import { registerSignOutCommand } from "./commands/sign-out";
import { registerStatusCommand } from "./commands/status";
import { registerSwitchAccountCommand } from "./commands/switch-account";
import { registerStatusBarMenuCommand } from "./commands/status-bar-menu";
import { registerBackupAccountsCommands } from "./commands/backup-accounts";
import { registerRecoveryCommands } from "./commands/recovery";
import { registerExportAnalyticsCommand } from "./commands/export-analytics";
import { registerTokenVaultCommands } from "./commands/token-vault-commands";
import { getManagedAccounts } from "./antigravity/account-registry";
import {
    getActiveWorkspaceBinding,
    setActiveWorkspaceBinding,
} from "./antigravity/workspace-binding-service";
import { AntigravityStatusBarManager } from "./status-bar/status-bar-manager";
import { registerAntigravityAccountWebview } from "./views/account-webview-provider";
import { TokenVaultService } from "./antigravity/token-vault-service";
import { Logger } from "./antigravity/logger";

export function activate(
    context: vscode.ExtensionContext,
): void {
    Logger.initialize(context);

    const tokenVault = new TokenVaultService(context.secrets);

    registerAddAccountCommand(context, tokenVault);
    registerAccountContextCommands(context);
    registerManageAccountsCommand(context, tokenVault);
    registerCurrentAccountCommand(context);
    registerSaveCurrentAccountCommand(context);
    registerAuthStatusCommand(context);
    registerSignInCommand(context);
    registerReAuthCommand(context);
    registerSignOutCommand(context);
    registerInspectBridgeCommand(context);
    registerStatusCommand(context);
    registerSwitchAccountCommand(context, tokenVault);

    const diagnoseCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.diagnose",
            diagnoseAntigravity,
        );

    const statusBarManager =
        new AntigravityStatusBarManager();

    const accountWebview =
        registerAntigravityAccountWebview(
            context,
            statusBarManager,
            tokenVault,
        );

    const tokenVaultCommands = registerTokenVaultCommands(
        context,
        tokenVault,
        async () => {
            await accountWebview.refresh();
        },
    );

    const statusBarMenuCommand =
        registerStatusBarMenuCommand(
            context,
            async () => {
                await accountWebview.refresh();
            },
        );

    const refreshCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.refreshAccountsView",
            async () => {
                await accountWebview.refresh();
            },
        );

    const backupCommands = registerBackupAccountsCommands(
        context,
        async () => {
            await accountWebview.refresh();
        },
    );

    const recoveryCommands = registerRecoveryCommands(
        context,
        async () => {
            await accountWebview.refresh();
        },
    );

    const exportAnalyticsCommand = registerExportAnalyticsCommand(context);

    const quotaOverviewCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.quotaOverview",
            async () => {
                await accountWebview.openQuotaMatrix();
            },
        );

    const focusViewCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.focusView",
            async () => {
                await vscode.commands.executeCommand(
                    "boygr.antigravityAccountSwitcher.accountsView.focus",
                );
            },
        );

    const showOutputCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.showOutputChannel",
            () => {
                Logger.show(false);
            },
        );

    const bindWorkspaceCommand =
        vscode.commands.registerCommand(
            "boygr.antigravityAccountSwitcher.bindWorkspaceAccount",
            async () => {
                const binding = getActiveWorkspaceBinding(context);
                if (!binding) {
                    vscode.window.showWarningMessage(
                        "Open a workspace folder first to bind an Antigravity account.",
                    );
                    return;
                }
                const saved = getManagedAccounts(context);
                const picks: Array<{ label: string; description?: string; email?: string }> = [
                    {
                        label: "$(circle-slash) Clear Workspace Binding",
                        description: binding.boundEmail ? `Currently bound to ${binding.boundEmail}` : "No account bound",
                        email: undefined,
                    },
                    ...saved.map(acc => ({
                        label: acc.label ? `${acc.label} (${acc.email})` : acc.email,
                        description: binding.boundEmail === acc.email.toLowerCase() ? "(Bound)" : acc.group,
                        email: acc.email,
                    })),
                ];

                const chosen = await vscode.window.showQuickPick(picks, {
                    placeHolder: `Bind an Antigravity account to workspace "${binding.workspaceName}"`,
                });
                if (!chosen) {
                    return;
                }
                await setActiveWorkspaceBinding(context, chosen.email);
                await accountWebview.refresh();
                vscode.window.showInformationMessage(
                    chosen.email
                        ? `Bound workspace "${binding.workspaceName}" to ${chosen.email}.`
                        : `Cleared account binding for workspace "${binding.workspaceName}".`,
                );
            },
        );

    context.subscriptions.push(
        statusBarManager,
        statusBarMenuCommand,
        focusViewCommand,
        showOutputCommand,
        diagnoseCommand,
        refreshCommand,
        exportAnalyticsCommand,
        quotaOverviewCommand,
        bindWorkspaceCommand,
        ...tokenVaultCommands,
        ...backupCommands,
        ...recoveryCommands,
    );
}

export function deactivate(): void {
    // Nothing else to clean up.
}
