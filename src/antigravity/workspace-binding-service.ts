import * as vscode from "vscode";

const WORKSPACE_BINDINGS_KEY = "boygr.antigravityAccountSwitcher.workspaceBindings.v1";

export interface WorkspaceBindingInfo {
    workspacePath: string;
    workspaceName: string;
    boundEmail?: string;
}

function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

function normalizeWorkspacePath(fsPath: string): string {
    return process.platform === "win32"
        ? fsPath.trim().toLowerCase()
        : fsPath.trim();
}

export function getActiveWorkspaceFolder(): { path: string; name: string } | null {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
        return null;
    }
    const primary = folders[0];
    return {
        path: primary.uri.fsPath,
        name: primary.name,
    };
}

export function getAllWorkspaceBindings(
    context: vscode.ExtensionContext,
): Record<string, string> {
    const raw = context.globalState.get<Record<string, string>>(WORKSPACE_BINDINGS_KEY);
    if (!raw || typeof raw !== "object") {
        return {};
    }
    return { ...raw };
}

export function getActiveWorkspaceBinding(
    context: vscode.ExtensionContext,
): WorkspaceBindingInfo | null {
    const folder = getActiveWorkspaceFolder();
    if (!folder) {
        return null;
    }
    const key = normalizeWorkspacePath(folder.path);
    const bindings = getAllWorkspaceBindings(context);
    return {
        workspacePath: folder.path,
        workspaceName: folder.name,
        boundEmail: bindings[key],
    };
}

export async function setActiveWorkspaceBinding(
    context: vscode.ExtensionContext,
    email: string | undefined,
): Promise<WorkspaceBindingInfo | null> {
    const folder = getActiveWorkspaceFolder();
    if (!folder) {
        return null;
    }
    const key = normalizeWorkspacePath(folder.path);
    const bindings = getAllWorkspaceBindings(context);

    if (!email || !email.trim()) {
        delete bindings[key];
    } else {
        bindings[key] = normalizeEmail(email);
    }

    await context.globalState.update(WORKSPACE_BINDINGS_KEY, bindings);
    return {
        workspacePath: folder.path,
        workspaceName: folder.name,
        boundEmail: bindings[key],
    };
}

export async function clearWorkspaceBindingsForEmail(
    context: vscode.ExtensionContext,
    email: string,
): Promise<void> {
    const normalized = normalizeEmail(email);
    if (!normalized) {
        return;
    }
    const bindings = getAllWorkspaceBindings(context);
    let changed = false;
    for (const [wsPath, boundEmail] of Object.entries(bindings)) {
        if (normalizeEmail(boundEmail) === normalized) {
            delete bindings[wsPath];
            changed = true;
        }
    }
    if (changed) {
        await context.globalState.update(WORKSPACE_BINDINGS_KEY, bindings);
    }
}
