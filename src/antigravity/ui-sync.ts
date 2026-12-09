import * as vscode from "vscode";

export interface UiSyncResult {
    syncedOfficialPanel: boolean;
    officialCommandExecuted?: string;
    error?: string;
}

let inFlightSyncPromise: Promise<UiSyncResult> | undefined;
let lastSyncCompletedAt = 0;
let lastSyncResult: UiSyncResult | undefined;
const SYNC_COALESCE_MS = 2500;

/**
 * Synchronizes Antigravity's official UI and sidebar after authentication state changes
 * (account switch, re-auth, sign-in, sign-out).
 *
 * Coalesces rapid back-to-back calls within SYNC_COALESCE_MS so the official chat panel
 * only refreshes once per switch/auth transition instead of flickering 2-3 times.
 */
export async function syncAntigravityUi(options?: {
    promptReloadOnFailure?: boolean;
}): Promise<UiSyncResult> {
    if (inFlightSyncPromise) {
        return inFlightSyncPromise;
    }
    if (lastSyncResult && Date.now() - lastSyncCompletedAt < SYNC_COALESCE_MS) {
        return lastSyncResult;
    }

    inFlightSyncPromise = performSyncAntigravityUi(options).finally(() => {
        inFlightSyncPromise = undefined;
    });
    return inFlightSyncPromise;
}

async function performSyncAntigravityUi(options?: {
    promptReloadOnFailure?: boolean;
}): Promise<UiSyncResult> {
    const result: UiSyncResult = {
        syncedOfficialPanel: false,
    };

    try {
        const config = vscode.workspace.getConfiguration(
            "boygr.antigravityAccountSwitcher",
        );
        const autoSync = config.get<boolean>("autoSyncOfficialUi", true);

        if (autoSync) {
            try {
                const commands = await vscode.commands.getCommands(true);
                const candidateCommands = [
                    "antigravity.handleAuthRefresh",
                    "antigravity.reconnect",
                    "antigravity.triggerUpdate",
                    "antigravity.connectHub",
                ];

                for (const cmd of candidateCommands) {
                    if (commands.includes(cmd)) {
                        try {
                            await vscode.commands.executeCommand(cmd);
                            result.syncedOfficialPanel = true;
                            result.officialCommandExecuted = cmd;
                            break;
                        } catch {
                            // Try next candidate command
                        }
                    }
                }
            } catch (err) {
                result.error = err instanceof Error ? err.message : String(err);
            }
        }
    } catch (configErr) {
        result.error = configErr instanceof Error ? configErr.message : String(configErr);
    }

    // Always refresh our own account switcher view safely
    try {
        await vscode.commands.executeCommand(
            "boygr.antigravityAccountSwitcher.refreshAccountsView",
        );
    } catch {
        // Silently ignore if view is not yet registered or ready
    }

    if (options?.promptReloadOnFailure && !result.syncedOfficialPanel) {
        await promptReloadFallback(
            "Official Antigravity panel could not be auto-synced. Reload window to update?",
        );
    }

    lastSyncResult = result;
    lastSyncCompletedAt = Date.now();
    return result;
}

/**
 * Fallback prompt allowing the user to reload the VS Code window as a last resort
 * if the official Antigravity extension panel does not update.
 */
export async function promptReloadFallback(customMessage?: string): Promise<boolean> {
    try {
        const message =
            customMessage ||
            "If the official Antigravity panel does not update, reload the window to synchronize.";

        const choice = await vscode.window.showInformationMessage(
            message,
            "Reload Window",
            "Later",
        );

        if (choice === "Reload Window") {
            await vscode.commands.executeCommand("workbench.action.reloadWindow");
            return true;
        }
    } catch {
        // Gracefully ignore dialog or execution issues
    }

    return false;
}
