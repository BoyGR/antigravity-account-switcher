import * as vscode from "vscode";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

import { IdeStateService, ProtobufUtils } from "./ide-state-service";

const execFileAsync = promisify(execFile);

export interface VaultCredentialRecord {
    userName: string;
    blobBase64: string;
    persist: number;
    updatedAt: number;
    picture?: string;
    ideState?: {
        oauthToken?: string;
        userStatus?: string;
    };
}

const VAULT_KEY_PREFIX = "antigravity.vault.token.";
const VAULT_INDEX_KEY = "antigravity.vault.index";
const TARGET_CREDENTIAL_NAME = "gemini:antigravity";
// Newer agy builds (v1.6+) keep the live session in this target; it takes precedence.
const UNIFIED_CREDENTIAL_NAME = "gemini:antigravity-unified";

function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function extractEmailFromJwt(jwtToken?: string): string | undefined {
    if (!jwtToken || typeof jwtToken !== "string") {
        return undefined;
    }
    try {
        const parts = jwtToken.split(".");
        if (parts.length >= 2) {
            const base64Url = parts[1];
            const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
            const payload = Buffer.from(base64, "base64").toString("utf-8");
            const data = JSON.parse(payload);
            if (data?.email && typeof data.email === "string") {
                return normalizeEmail(data.email);
            }
        }
    } catch {
        // Ignore
    }
    return undefined;
}

export function extractEmailFromCredentialBlob(blobBase64?: string): string | undefined {
    if (!blobBase64 || typeof blobBase64 !== "string") {
        return undefined;
    }
    try {
        const jsonText = Buffer.from(blobBase64, "base64").toString("utf-8");
        const cred = JSON.parse(jsonText);
        const idToken = cred?.id_token || cred?.token?.id_token;
        if (idToken) {
            const email = extractEmailFromJwt(idToken);
            if (email) {
                return email;
            }
        }
        const rawEmail = cred?.id_token_email || cred?.email || cred?.account_email || cred?.token?.email;
        if (rawEmail && typeof rawEmail === "string") {
            return normalizeEmail(rawEmail);
        }
    } catch {
        // Ignore
    }
    return undefined;
}

/**
 * Ensures the credential JSON carries the `unified` marker used by the
 * `gemini:antigravity-unified` target. Returns the input unchanged on any parse issue.
 */
function withUnifiedFlag(blobBase64: string): string {
    try {
        const cred = JSON.parse(Buffer.from(blobBase64, "base64").toString("utf-8"));
        if (cred && typeof cred === "object" && cred.unified !== true) {
            cred.unified = true;
            return Buffer.from(JSON.stringify(cred), "utf-8").toString("base64");
        }
    } catch {
        // Keep original payload
    }
    return blobBase64;
}

function hasValidOAuthPayload(blobBase64?: string): boolean {
    if (!blobBase64 || typeof blobBase64 !== "string") {
        return false;
    }
    try {
        const jsonText = Buffer.from(blobBase64, "base64").toString("utf-8");
        const cred = JSON.parse(jsonText);
        return Boolean(
            cred?.token?.refresh_token ||
            cred?.token?.access_token ||
            cred?.refresh_token ||
            cred?.access_token,
        );
    } catch {
        return false;
    }
}

function normalizeRawCredentialToBase64(rawText: string): string | null {
    const trimmed = rawText.trim();
    if (!trimmed) {
        return null;
    }

    // go-keyring prefixes non-UTF8 payloads with "go-keyring-base64:"
    if (trimmed.startsWith("go-keyring-base64:")) {
        const b64 = trimmed.slice("go-keyring-base64:".length).trim();
        return b64 || null;
    }

    // Plain UTF-8 JSON credential payload
    if (trimmed.startsWith("{")) {
        return Buffer.from(trimmed, "utf-8").toString("base64");
    }

    // Already base64-encoded JSON
    try {
        const decoded = Buffer.from(trimmed, "base64").toString("utf-8").trim();
        if (decoded.startsWith("{")) {
            return trimmed;
        }
    } catch {
        // Ignore
    }

    return Buffer.from(trimmed, "utf-8").toString("base64");
}

export function extractEmailFromIdeState(ideState?: { oauthToken?: string; userStatus?: string }): string | undefined {
    if (!ideState) {
        return undefined;
    }
    if (ideState.userStatus) {
        try {
            const raw = Buffer.from(ideState.userStatus, "base64").toString("utf-8");
            const match = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.exec(raw);
            if (match) {
                return normalizeEmail(match[0]);
            }
        } catch {
            // Ignore
        }
    }
    if (ideState.oauthToken) {
        try {
            const raw = Buffer.from(ideState.oauthToken, "base64").toString("utf-8");
            const jwtMatch = /eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]*/.exec(raw);
            if (jwtMatch) {
                const email = extractEmailFromJwt(jwtMatch[0]);
                if (email) {
                    return email;
                }
            }
            const match = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.exec(raw);
            if (match) {
                return normalizeEmail(match[0]);
            }
        } catch {
            // Ignore
        }
    }
    return undefined;
}


/**
 * C# definition for Win32 CredReadW and CredWriteW via Advapi32.dll
 */
const WIN_CRED_CS_DEFINITION = `
using System;
using System.Runtime.InteropServices;

public class WinCredVaultInterop {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct CREDENTIAL {
        public int Flags;
        public int Type;
        public string TargetName;
        public string Comment;
        public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
        public int CredentialBlobSize;
        public IntPtr CredentialBlob;
        public int Persist;
        public int AttributeCount;
        public IntPtr Attributes;
        public string TargetAlias;
        public string UserName;
    }

    [DllImport("Advapi32.dll", SetLastError = true, EntryPoint = "CredReadW", CharSet = CharSet.Unicode)]
    public static extern bool CredRead(string target, int type, int reservedFlag, out IntPtr credentialPtr);

    [DllImport("Advapi32.dll", SetLastError = true, EntryPoint = "CredWriteW", CharSet = CharSet.Unicode)]
    public static extern bool CredWrite([In] ref CREDENTIAL credential, int flags);

    [DllImport("Advapi32.dll", SetLastError = true, EntryPoint = "CredDeleteW", CharSet = CharSet.Unicode)]
    public static extern bool CredDelete(string target, int type, int flags);

    [DllImport("Advapi32.dll", SetLastError = true, EntryPoint = "CredFree")]
    public static extern void CredFree(IntPtr buffer);
}
`;

export class TokenVaultService {
    private readonly secrets: vscode.SecretStorage;

    constructor(secrets: vscode.SecretStorage) {
        this.secrets = secrets;
    }

    /**
     * Token swapping supports Windows (Credential Manager), macOS (Keychain + standalone token file),
     * and Linux (libsecret/secret-tool + standalone token file).
     */
    public isSupported(): boolean {
        return (
            process.platform === "win32" ||
            process.platform === "darwin" ||
            process.platform === "linux"
        );
    }

    private getStandaloneTokenFilePath(): string {
        return path.join(os.homedir(), ".gemini", "jetski-standalone-oauth-token");
    }

    private runCommandWithStdin(
        command: string,
        args: string[],
        stdinContent: string,
        timeoutMs = 10000,
    ): Promise<boolean> {
        return new Promise<boolean>(resolve => {
            try {
                const child = spawn(command, args, {
                    stdio: ["pipe", "ignore", "ignore"],
                });
                let settled = false;
                const finish = (ok: boolean) => {
                    if (!settled) {
                        settled = true;
                        clearTimeout(timer);
                        resolve(ok);
                    }
                };
                const timer = setTimeout(() => {
                    try {
                        child.kill("SIGKILL");
                    } catch {
                        // Ignore
                    }
                    finish(false);
                }, timeoutMs);

                child.on("error", () => finish(false));
                child.on("close", code => finish(code === 0));
                child.stdin.on("error", () => finish(false));
                child.stdin.write(stdinContent, "utf-8");
                child.stdin.end();
            } catch {
                resolve(false);
            }
        });
    }

    private readStandaloneTokenFile(): {
        userName: string;
        blobBase64: string;
        persist: number;
    } | null {
        try {
            const tokenPath = this.getStandaloneTokenFilePath();
            if (!fs.existsSync(tokenPath)) {
                return null;
            }
            const raw = fs.readFileSync(tokenPath, "utf-8");
            const blobBase64 = normalizeRawCredentialToBase64(raw);
            if (!blobBase64) {
                return null;
            }
            return {
                userName: "antigravity",
                blobBase64,
                persist: 2,
            };
        } catch {
            return null;
        }
    }

    private writeStandaloneTokenFile(utf8Payload: string): boolean {
        try {
            const tokenPath = this.getStandaloneTokenFilePath();
            const dir = path.dirname(tokenPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
            }
            fs.writeFileSync(tokenPath, utf8Payload, { encoding: "utf-8", mode: 0o600 });
            try {
                fs.chmodSync(tokenPath, 0o600);
            } catch {
                // Best effort
            }
            return true;
        } catch {
            return false;
        }
    }

    private getVaultKey(email: string): string {
        return `${VAULT_KEY_PREFIX}${normalizeEmail(email)}`;
    }

    private async runPowerShell(script: string): Promise<string> {
        const { stdout } = await execFileAsync(
            "powershell.exe",
            [
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                script,
            ],
            {
                windowsHide: true,
                maxBuffer: 4 * 1024 * 1024,
                timeout: 10000,
            },
        );

        return stdout.trim();
    }

    /**
     * Reads the current raw credential blob directly from OS Credential Store (gemini:antigravity)
     * or the standalone token file on macOS / Linux.
     */
    public async readSystemCredential(): Promise<{
        userName: string;
        blobBase64: string;
        persist: number;
    } | null> {
        if (!this.isSupported()) {
            return null;
        }

        if (process.platform === "darwin") {
            try {
                const { stdout } = await execFileAsync(
                    "security",
                    ["find-generic-password", "-s", TARGET_CREDENTIAL_NAME, "-w"],
                    { timeout: 8000, maxBuffer: 4 * 1024 * 1024 },
                );
                const blobBase64 = normalizeRawCredentialToBase64(stdout);
                if (blobBase64) {
                    return {
                        userName: "antigravity",
                        blobBase64,
                        persist: 2,
                    };
                }
            } catch {
                // Fall back to standalone token file
            }
            return this.readStandaloneTokenFile();
        }

        if (process.platform === "linux") {
            const lookupAttempts: string[][] = [
                ["lookup", "service", TARGET_CREDENTIAL_NAME, "username", "antigravity"],
                ["lookup", "service", TARGET_CREDENTIAL_NAME],
            ];
            for (const args of lookupAttempts) {
                try {
                    const { stdout } = await execFileAsync("secret-tool", args, {
                        timeout: 8000,
                        maxBuffer: 4 * 1024 * 1024,
                    });
                    const blobBase64 = normalizeRawCredentialToBase64(stdout);
                    if (blobBase64) {
                        return {
                            userName: "antigravity",
                            blobBase64,
                            persist: 2,
                        };
                    }
                } catch {
                    // Try next lookup or fall back to standalone token file
                }
            }
            return this.readStandaloneTokenFile();
        }

        const script = `
$def = @'
${WIN_CRED_CS_DEFINITION}
'@
if (-not ([System.Management.Automation.PSTypeName]'WinCredVaultInterop').Type) {
    Add-Type -TypeDefinition $def
}

$ptr = [IntPtr]::Zero
$found = $false
foreach ($target in @('${UNIFIED_CREDENTIAL_NAME}', '${TARGET_CREDENTIAL_NAME}')) {
    $ptr = [IntPtr]::Zero
    if ([WinCredVaultInterop]::CredRead($target, 1, 0, [ref]$ptr) -and $ptr -ne [IntPtr]::Zero) { $found = $true; break }
}
if ($found) {
    $c = [System.Runtime.InteropServices.Marshal]::PtrToStructure($ptr, [type][WinCredVaultInterop+CREDENTIAL])
    $bytes = New-Object byte[] $c.CredentialBlobSize
    [System.Runtime.InteropServices.Marshal]::Copy($c.CredentialBlob, $bytes, 0, $c.CredentialBlobSize)
    $b64 = [Convert]::ToBase64String($bytes)
    $out = @{
        userName = $c.UserName
        blobBase64 = $b64
        persist = $c.Persist
    }
    [WinCredVaultInterop]::CredFree($ptr)
    $out | ConvertTo-Json -Compress
} else {
    Write-Output "NULL"
}
`;

        try {
            const output = await this.runPowerShell(script);
            if (!output || output === "NULL") {
                return null;
            }

            const parsed = JSON.parse(output) as {
                userName?: string;
                blobBase64?: string;
                persist?: number;
            };

            if (!parsed.blobBase64) {
                return null;
            }

            return {
                userName: parsed.userName || "antigravity",
                blobBase64: parsed.blobBase64,
                persist: typeof parsed.persist === "number" ? parsed.persist : 2,
            };
        } catch {
            return null;
        }
    }

    /**
     * Writes a credential blob directly into OS Credential Store (gemini:antigravity)
     * and standalone token file on macOS / Linux.
     */
    public async writeSystemCredential(
        userName: string,
        blobBase64: string,
        persist = 2,
    ): Promise<boolean> {
        if (!this.isSupported()) {
            return false;
        }

        if (process.platform === "darwin") {
            const utf8Payload = Buffer.from(blobBase64, "base64").toString("utf-8");
            const accountName = userName || "antigravity";
            let keychainOk = false;
            try {
                await execFileAsync(
                    "security",
                    [
                        "add-generic-password",
                        "-U",
                        "-s",
                        TARGET_CREDENTIAL_NAME,
                        "-a",
                        accountName,
                        "-w",
                        utf8Payload,
                    ],
                    { timeout: 8000 },
                );
                keychainOk = true;
            } catch {
                keychainOk = false;
            }
            const fileOk = this.writeStandaloneTokenFile(utf8Payload);
            return keychainOk || fileOk;
        }

        if (process.platform === "linux") {
            const utf8Payload = Buffer.from(blobBase64, "base64").toString("utf-8");
            const accountName = userName || "antigravity";
            // Pass secret via stdin to secret-tool so the token never appears in process args
            const keyringOk = await this.runCommandWithStdin(
                "secret-tool",
                [
                    "store",
                    `--label=${TARGET_CREDENTIAL_NAME}`,
                    "service",
                    TARGET_CREDENTIAL_NAME,
                    "username",
                    accountName,
                ],
                utf8Payload,
            );
            const fileOk = this.writeStandaloneTokenFile(utf8Payload);
            return keyringOk || fileOk;
        }

        const script = `
$def = @'
${WIN_CRED_CS_DEFINITION}
'@
if (-not ([System.Management.Automation.PSTypeName]'WinCredVaultInterop').Type) {
    Add-Type -TypeDefinition $def
}

$userName = '${userName}'
$persist = ${persist}
$ok = $true

foreach ($entry in @(
    @{ Target = '${UNIFIED_CREDENTIAL_NAME}'; B64 = '${withUnifiedFlag(blobBase64)}' },
    @{ Target = '${TARGET_CREDENTIAL_NAME}'; B64 = '${blobBase64}' }
)) {
    $bytes = [Convert]::FromBase64String($entry.B64)
    $blobPtr = [System.Runtime.InteropServices.Marshal]::AllocHGlobal($bytes.Length)
    [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $blobPtr, $bytes.Length)

    $c = New-Object WinCredVaultInterop+CREDENTIAL
    $c.Type = 1 # CRED_TYPE_GENERIC
    $c.TargetName = $entry.Target
    $c.UserName = $userName
    $c.CredentialBlobSize = $bytes.Length
    $c.CredentialBlob = $blobPtr
    $c.Persist = $persist

    if (-not [WinCredVaultInterop]::CredWrite([ref]$c, 0)) { $ok = $false }
    [System.Runtime.InteropServices.Marshal]::FreeHGlobal($blobPtr)
}

if ($ok) {
    Write-Output "OK"
} else {
    Write-Output "FAIL"
}
`;

        try {
            const output = await this.runPowerShell(script);
            return output.includes("OK");
        } catch {
            return false;
        }
    }

    /**
     * Captures the active credential from the system and encrypts it in SecretStorage for the specified email.
     * Verifies that the internal token identity matches the requested email to prevent cross-contamination.
     */
    public async captureActiveCredential(
        email: string,
        context?: vscode.ExtensionContext,
    ): Promise<boolean> {
        const normalized = normalizeEmail(email);
        if (!normalized) {
            return false;
        }

        const existingRecord = await this.getCredentialRecord(normalized).catch(() => null);

        // 1. Read and validate system credential (gemini:antigravity)
        const systemCred = await this.readSystemCredential();
        let validBlobBase64: string | undefined;
        let userName = "antigravity";
        let persist = 2;

        if (systemCred?.blobBase64) {
            const systemEmail = extractEmailFromCredentialBlob(systemCred.blobBase64);
            // Capture systemCred only when its embedded identity matches the target email.
            // On Windows an unidentifiable credential is never assigned to an arbitrary account.
            if (
                (systemEmail && systemEmail === normalized) ||
                (!systemEmail && process.platform !== "win32" && hasValidOAuthPayload(systemCred.blobBase64))
            ) {
                validBlobBase64 = systemCred.blobBase64;
                userName = systemCred.userName || "antigravity";
                persist = systemCred.persist;
            }
        }

        // 2. Read and validate IDE state if running in Antigravity IDE
        let validIdeState: { oauthToken?: string; userStatus?: string } | undefined;
        if (context && IdeStateService.isAntigravityIde()) {
            const ideState = (await IdeStateService.captureCurrentIdeState(context)) || undefined;
            if (ideState) {
                const ideEmail = extractEmailFromIdeState(ideState);
                if (ideEmail && ideEmail === normalized) {
                    validIdeState = ideState;
                }
            }
        }

        // Preserve existing valid vault fields if current live state belongs to another account
        if (!validBlobBase64 && existingRecord?.blobBase64) {
            const existingEmail = extractEmailFromCredentialBlob(existingRecord.blobBase64);
            if (existingEmail === normalized) {
                validBlobBase64 = existingRecord.blobBase64;
                userName = existingRecord.userName || "antigravity";
                persist = existingRecord.persist;
            }
        }

        if (!validIdeState && existingRecord?.ideState) {
            const existingIdeEmail = extractEmailFromIdeState(existingRecord.ideState);
            if (existingIdeEmail === normalized) {
                validIdeState = existingRecord.ideState;
            }
        }

        // If neither system credential nor IDE state belongs to the requested account,
        // abort saving to avoid contaminating the vault
        if (!validBlobBase64 && !validIdeState) {
            return false;
        }

        const record: VaultCredentialRecord = {
            userName,
            blobBase64: validBlobBase64 || "",
            persist,
            updatedAt: Date.now(),
            picture: existingRecord?.picture,
            ideState: validIdeState,
        };

        await this.secrets.store(
            this.getVaultKey(normalized),
            JSON.stringify(record),
        );

        await this.addToIndex(normalized);
        return true;
    }

    /**
     * Directly saves OAuth tokens received from OAuth flow into SecretStorage,
     * formatting both the Windows Credential blob (gemini:antigravity) and
     * Protobuf entries (state.vscdb) for Antigravity IDE.
     */
    public async saveAccountOAuthTokens(
        email: string,
        tokens: {
            accessToken: string;
            refreshToken: string;
            expiresIn: number;
            idToken?: string;
        },
        picture?: string,
        context?: vscode.ExtensionContext,
    ): Promise<boolean> {
        const normalized = normalizeEmail(email);
        if (!normalized) {
            return false;
        }

        const expiryDate = new Date(Date.now() + tokens.expiresIn * 1000).toISOString();
        const systemCredJson = {
            token: {
                access_token: tokens.accessToken,
                refresh_token: tokens.refreshToken,
                token_type: "Bearer",
                expiry: expiryDate,
            },
            id_token: tokens.idToken || "",
            id_token_email: normalized,
            auth_method: "consumer",
        };

        const blobBase64 = Buffer.from(JSON.stringify(systemCredJson), "utf-8").toString("base64");

        const expirySeconds = Math.floor((Date.now() + tokens.expiresIn * 1000) / 1000);
        const oauthToken = ProtobufUtils.createUnifiedOAuthToken(
            tokens.accessToken,
            tokens.refreshToken,
            expirySeconds,
            false,
            tokens.idToken,
            normalized,
        );
        const userStatus = ProtobufUtils.createUnifiedUserStatus(normalized);

        const record: VaultCredentialRecord = {
            userName: "antigravity",
            blobBase64,
            persist: 2,
            updatedAt: Date.now(),
            picture: picture || undefined,
            ideState: {
                oauthToken,
                userStatus,
            },
        };

        await this.secrets.store(
            this.getVaultKey(normalized),
            JSON.stringify(record),
        );

        await this.addToIndex(normalized);
        return true;
    }

    /**
     * Retrieves the cached picture URL from a vaulted account record.
     */
    public async getAccountPicture(email: string): Promise<string | undefined> {
        const record = await this.getCredentialRecord(email);
        return record?.picture;
    }

    /**
     * Alias for captureActiveCredential.
     */
    public async saveActiveCredential(
        email: string,
        context?: vscode.ExtensionContext,
    ): Promise<boolean> {
        return this.captureActiveCredential(email, context);
    }

    /**
     * Retrieves the parsed VaultCredentialRecord for an email.
     * Includes an anti-corruption integrity check to guarantee the stored tokens belong to this email.
     */
    public async getCredentialRecord(
        email: string,
    ): Promise<VaultCredentialRecord | null> {
        const normalized = normalizeEmail(email);
        if (!normalized) {
            return null;
        }

        const storedJson = await this.secrets.get(this.getVaultKey(normalized));
        if (!storedJson) {
            return null;
        }

        try {
            const record = JSON.parse(storedJson) as VaultCredentialRecord;

            // Anti-corruption check: Ensure internal tokens/identities belong to this email
            let isCorrupt = false;
            if (record.blobBase64) {
                const blobEmail = extractEmailFromCredentialBlob(record.blobBase64);
                if (blobEmail && blobEmail !== normalized) {
                    isCorrupt = true;
                }
            }
            if (record.ideState) {
                const ideEmail = extractEmailFromIdeState(record.ideState);
                if (ideEmail && ideEmail !== normalized) {
                    isCorrupt = true;
                }
            }

            if (isCorrupt) {
                // Auto-purge corrupted record to heal the vault
                await this.secrets.delete(this.getVaultKey(normalized));
                await this.removeFromIndex(normalized);
                return null;
            }

            return record;
        } catch {
            return null;
        }
    }

    /**
     * Retrieves or reconstructs the Protobuf state.vscdb entries for Antigravity IDE.
     */
    public async getIdeState(
        email: string,
    ): Promise<{ oauthToken: string; userStatus: string } | null> {
        const record = await this.getCredentialRecord(email);
        if (!record) {
            return null;
        }

        if (record.ideState?.oauthToken && record.ideState?.userStatus) {
            return {
                oauthToken: record.ideState.oauthToken,
                userStatus: record.ideState.userStatus,
            };
        }

        // Synthesize ideState from blobBase64 if not directly captured
        if (record.blobBase64) {
            try {
                const text = Buffer.from(record.blobBase64, "base64").toString("utf-8");
                const credJson = JSON.parse(text);
                const tokenObj = credJson.token;
                if (tokenObj?.access_token && tokenObj?.refresh_token) {
                    const expiryDate = tokenObj.expiry
                        ? new Date(tokenObj.expiry)
                        : new Date(Date.now() + 3600 * 1000);
                    const expirySeconds = Math.floor(expiryDate.getTime() / 1000);
                    const oauthToken = ProtobufUtils.createUnifiedOAuthToken(
                        tokenObj.access_token,
                        tokenObj.refresh_token,
                        expirySeconds,
                        false,
                        credJson.id_token,
                        email,
                    );
                    const userStatus = ProtobufUtils.createUnifiedUserStatus(email);
                    return { oauthToken, userStatus };
                }
            } catch {
                // Ignore parse errors
            }
        }

        return null;
    }

    /**
     * Applies a vaulted credential for targetEmail by writing it to OS Credential Store (gemini:antigravity).
     */
    public async applyCredential(email: string): Promise<boolean> {
        const normalized = normalizeEmail(email);
        if (!normalized) {
            return false;
        }

        const record = await this.getCredentialRecord(normalized);
        if (!record || !record.blobBase64) {
            return false;
        }

        const blobEmail = extractEmailFromCredentialBlob(record.blobBase64);
        if (blobEmail && blobEmail !== normalized) {
            return false;
        }

        return await this.writeSystemCredential(
            record.userName || "antigravity",
            record.blobBase64,
            record.persist || 2,
        );
    }

    /**
     * Checks whether a valid, non-corrupted encrypted credential is saved in the vault for the given email
     * AND can actually be used for instant switching on the current platform & editor.
     */
    public async hasCredential(email: string): Promise<boolean> {
        if (!this.isSupported()) {
            return false;
        }

        const normalized = normalizeEmail(email);
        if (!normalized) {
            return false;
        }

        const record = await this.getCredentialRecord(normalized);
        if (!record) {
            return false;
        }

        // A saved blob that identifies a different account is contaminated and must not be used.
        const blobEmail = extractEmailFromCredentialBlob(record.blobBase64);
        if (blobEmail && blobEmail !== normalized) {
            if (!(IdeStateService.isAntigravityIde() && record.ideState?.oauthToken && record.ideState?.userStatus)) {
                return false;
            }
        }

        if (IdeStateService.isAntigravityIde()) {
            return Boolean(record.blobBase64 || (record.ideState?.oauthToken && record.ideState?.userStatus));
        }

        // In VS Code / Cursor (hub mode), applyCredential requires blobBase64
        return Boolean(record.blobBase64);
    }

    /**
     * Returns only the vaulted emails that are actually eligible for instant switching
     * on the current platform and editor.
     */
    public async getInstantSwitchableEmails(): Promise<string[]> {
        if (!this.isSupported()) {
            return [];
        }

        const emails = await this.getVaultedEmails();
        const eligible: string[] = [];
        for (const email of emails) {
            if (await this.hasCredential(email).catch(() => false)) {
                eligible.push(email);
            }
        }
        return eligible;
    }

    /**
     * Removes a specific account from the vault, optionally revoking its OAuth token
     * with Google's official revocation endpoint first (best-effort).
     */
    public async revokeAndRemoveCredential(
        email: string,
        revokeOAuth = true,
    ): Promise<{ removed: boolean; revoked: boolean }> {
        const normalized = normalizeEmail(email);
        if (!normalized) {
            return { removed: false, revoked: false };
        }

        let revoked = false;
        if (revokeOAuth) {
            const record = await this.getCredentialRecord(normalized).catch(() => null);
            if (record?.blobBase64) {
                try {
                    const jsonText = Buffer.from(record.blobBase64, "base64").toString("utf-8");
                    const cred = JSON.parse(jsonText);
                    const tokenToRevoke =
                        cred?.token?.refresh_token ||
                        cred?.refresh_token ||
                        cred?.token?.access_token ||
                        cred?.access_token;

                    if (typeof tokenToRevoke === "string" && tokenToRevoke.trim()) {
                        const controller = new AbortController();
                        const timer = setTimeout(() => controller.abort(), 5000);
                        try {
                            const res = await fetch("https://oauth2.googleapis.com/revoke", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded",
                                },
                                body: new URLSearchParams({ token: tokenToRevoke.trim() }).toString(),
                                signal: controller.signal,
                            });
                            revoked = res.ok;
                        } finally {
                            clearTimeout(timer);
                        }
                    }
                } catch {
                    // Best-effort revocation; always proceed to remove local vault record
                }
            }
        }

        await this.removeCredential(normalized);
        return { removed: true, revoked };
    }

    /**
     * Removes a specific account from the vault.
     */
    public async removeCredential(email: string): Promise<void> {
        const normalized = normalizeEmail(email);
        if (!normalized) {
            return;
        }

        await this.secrets.delete(this.getVaultKey(normalized));
        await this.removeFromIndex(normalized);
    }

    /**
     * Clears all vaulted credentials.
     */
    public async clearAllCredentials(): Promise<void> {
        const emails = await this.getVaultedEmails();
        for (const email of emails) {
            await this.secrets.delete(this.getVaultKey(email));
        }
        await this.secrets.delete(VAULT_INDEX_KEY);
    }

    /**
     * Returns a list of all emails currently saved in the vault.
     */
    public async getVaultedEmails(): Promise<string[]> {
        const raw = await this.secrets.get(VAULT_INDEX_KEY);
        if (!raw) {
            return [];
        }

        try {
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
                return list.filter((e): e is string => typeof e === "string");
            }
        } catch {
            // Ignore parse error
        }

        return [];
    }

    private async addToIndex(email: string): Promise<void> {
        const current = await this.getVaultedEmails();
        if (!current.includes(email)) {
            current.push(email);
            await this.secrets.store(VAULT_INDEX_KEY, JSON.stringify(current));
        }
    }

    private async removeFromIndex(email: string): Promise<void> {
        const current = await this.getVaultedEmails();
        const filtered = current.filter(e => e !== email);
        await this.secrets.store(VAULT_INDEX_KEY, JSON.stringify(filtered));
    }
}
