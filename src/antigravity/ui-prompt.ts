import * as vscode from "vscode";

export interface ChoiceAction {
    id: string;
    label: string;
    primary?: boolean;
}

export interface ChoiceRequest {
    title: string;
    subject?: string;
    message: string;
    hint?: string;
    actions: ChoiceAction[];
}

/**
 * Asker implemented by the Accounts webview. Resolves with the chosen action id,
 * `undefined` when dismissed, or `null` when the webview is unavailable.
 */
type ChoiceAsker = (request: ChoiceRequest) => Promise<string | undefined | null>;

let registeredAsker: ChoiceAsker | undefined;

export function registerChoiceAsker(asker: ChoiceAsker | undefined): void {
    registeredAsker = asker;
}

/**
 * Shows a choice dialog styled like the other dialogs of the Accounts panel.
 * Falls back to a native VS Code modal when the panel is not available.
 * Returns the chosen action id, or undefined when dismissed.
 */
export async function askChoice(request: ChoiceRequest): Promise<string | undefined> {
    if (registeredAsker) {
        try {
            const result = await registeredAsker(request);
            if (result !== null) {
                return result ?? undefined;
            }
        } catch {
            // Fall through to native modal
        }
    }

    const detail = [request.subject, request.message, request.hint]
        .filter(Boolean)
        .join("\n\n");
    const labels = request.actions.map(action => action.label);
    const picked = await vscode.window.showInformationMessage(
        `${request.title}\n\n${detail}`,
        { modal: true },
        ...labels,
    );
    return request.actions.find(action => action.label === picked)?.id;
}
