import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";

import {
    AntigravityQuotaSummaryBucket,
    AntigravityQuotaSummaryGroup,
    AntigravityQuotaSummarySnapshot,
} from "./hub-auth-client";

const IMAGE_QUOTA_STATE_KEY = "boygr.antigravityAccountSwitcher.imageQuota429.v1";

interface DetectedImageQuotaEvent {
    detectedAtMs: number;
    resetAtMs: number;
    resetTime: string;
}

interface StoredImageQuotaState {
    /** Map of normalized email -> active 429 cooldown event */
    byEmail: Record<string, DetectedImageQuotaEvent>;
    /** Most recent detectedAtMs already attributed to an email */
    lastAttributedEventMs?: number;
    lastAttributedEmail?: string;
}

/**
 * Parses Go-style duration strings such as "72h1m19s", "2d5h30m", "45m12s", "30s".
 */
function parseDurationMs(raw: string): number | null {
    const regex = /(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?!s))?\s*(?:(\d+(?:\.\d+)?)\s*s)?/i;
    const match = regex.exec(raw.trim());
    if (!match) {
        return null;
    }

    const days = match[1] ? parseInt(match[1], 10) : 0;
    const hours = match[2] ? parseInt(match[2], 10) : 0;
    const minutes = match[3] ? parseInt(match[3], 10) : 0;
    const seconds = match[4] ? parseFloat(match[4]) : 0;

    const totalMs = (((days * 24 + hours) * 60 + minutes) * 60 + seconds) * 1000;
    return totalMs > 0 ? Math.round(totalMs) : null;
}

/**
 * Reads up to the last `maxBytes` of a file to scan recent log lines quickly.
 */
function readTailUtf8(filePath: string, maxBytes = 96 * 1024): string {
    const stat = fs.statSync(filePath);
    const size = stat.size;
    if (size <= 0) {
        return "";
    }
    const readSize = Math.min(size, maxBytes);
    const start = size - readSize;
    const fd = fs.openSync(filePath, "r");
    try {
        const buffer = Buffer.alloc(readSize);
        fs.readSync(fd, buffer, 0, readSize, start);
        return buffer.toString("utf-8");
    } finally {
        fs.closeSync(fd);
    }
}

/**
 * Scans the most recently modified Antigravity conversation transcripts for
 * HTTP 429 "image generation quota exceeded ... Your quota will reset after <duration>" errors.
 */
export function detectRecentImageGenerationQuotaLimit(): DetectedImageQuotaEvent | null {
    const home = os.homedir();
    const brainDirs = [
        path.join(home, ".gemini", "antigravity", "brain"),
        path.join(home, ".gemini", "antigravity-ide", "brain"),
    ];

    const now = Date.now();
    const maxAgeMs = 7 * 24 * 60 * 60 * 1000; // 7 days
    const candidates: Array<{ filePath: string; mtimeMs: number }> = [];

    for (const brainDir of brainDirs) {
        if (!fs.existsSync(brainDir)) {
            continue;
        }
        let entries: string[] = [];
        try {
            entries = fs.readdirSync(brainDir);
        } catch {
            continue;
        }

        for (const entry of entries) {
            const transcriptPath = path.join(
                brainDir,
                entry,
                ".system_generated",
                "logs",
                "transcript.jsonl",
            );
            try {
                const stat = fs.statSync(transcriptPath);
                if (now - stat.mtimeMs <= maxAgeMs) {
                    candidates.push({ filePath: transcriptPath, mtimeMs: stat.mtimeMs });
                }
            } catch {
                // Ignore missing or unreadable transcripts
            }
        }
    }

    if (candidates.length === 0) {
        return null;
    }

    // Only inspect the 12 most recently modified transcripts for speed
    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
    const recentFiles = candidates.slice(0, 12);

    const resetPattern =
        /image generation quota exceeded[\s\S]{0,400}?reset after\s+([0-9dhms.\s]+?)(?:[.:,"'\n\r]|$)/i;

    let latestEvent: DetectedImageQuotaEvent | null = null;

    for (const file of recentFiles) {
        try {
            const tail = readTailUtf8(file.filePath);
            if (!tail.toLowerCase().includes("image generation quota exceeded")) {
                continue;
            }

            const lines = tail.split(/\r?\n/);
            for (let i = lines.length - 1; i >= 0; i -= 1) {
                const line = lines[i];
                if (!line || !line.toLowerCase().includes("image generation quota exceeded")) {
                    continue;
                }

                const match = resetPattern.exec(line);
                if (!match?.[1]) {
                    continue;
                }

                const durationMs = parseDurationMs(match[1]);
                if (!durationMs) {
                    continue;
                }

                let eventMs = file.mtimeMs;
                const tsMatch = /"created_at"\s*:\s*"([^"]+)"/.exec(line);
                if (tsMatch?.[1]) {
                    const parsedTs = Date.parse(tsMatch[1]);
                    if (Number.isFinite(parsedTs)) {
                        eventMs = parsedTs;
                    }
                }

                const resetAtMs = eventMs + durationMs;
                if (resetAtMs <= now) {
                    continue;
                }

                if (!latestEvent || eventMs > latestEvent.detectedAtMs) {
                    latestEvent = {
                        detectedAtMs: eventMs,
                        resetAtMs,
                        resetTime: new Date(resetAtMs).toISOString(),
                    };
                }
                break;
            }
        } catch {
            // Ignore unreadable file
        }
    }

    return latestEvent;
}

/**
 * Dynamically attaches an active Image Generator 429 cooldown group to the current
 * account's quota snapshot if the backend hasn't already provided an image quota group.
 * Tracks per-account ownership in globalState so switching accounts never leaks cooldowns.
 */
export async function attachDetectedImageQuota(
    context: vscode.ExtensionContext,
    email: string,
    snapshot: AntigravityQuotaSummarySnapshot,
): Promise<AntigravityQuotaSummarySnapshot> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
        return snapshot;
    }

    // If the official backend already includes an image generation bucket/group, use it as-is
    const alreadyHasImageQuota =
        snapshot.groups.some(g => /image|imagen|banana/i.test(String(g.displayName || ""))) ||
        snapshot.buckets.some(b => /image-generator|imagen|banana/i.test(String(b.bucketId || b.displayName || "")));
    if (alreadyHasImageQuota) {
        return snapshot;
    }

    const now = Date.now();
    const stored = context.globalState.get<StoredImageQuotaState>(IMAGE_QUOTA_STATE_KEY) || {
        byEmail: {},
    };
    const byEmail: Record<string, DetectedImageQuotaEvent> = { ...(stored.byEmail || {}) };

    // Prune expired entries and remember accounts whose cooldown has elapsed
    const elapsedByEmail: Record<string, boolean> = { ...(stored as { elapsedByEmail?: Record<string, boolean> }).elapsedByEmail };
    let dirty = false;
    for (const [key, evt] of Object.entries(byEmail)) {
        if (!evt || evt.resetAtMs <= now) {
            delete byEmail[key];
            elapsedByEmail[key] = true;
            dirty = true;
        }
    }

    // Detect any brand-new 429 image generation event from local transcripts
    const detected = detectRecentImageGenerationQuotaLimit();
    let lastAttributedEventMs = stored.lastAttributedEventMs;
    let lastAttributedEmail = stored.lastAttributedEmail;

    if (detected && detected.resetAtMs > now) {
        const isNewEvent =
            !lastAttributedEventMs ||
            Math.abs(detected.detectedAtMs - lastAttributedEventMs) > 2000;

        if (isNewEvent) {
            // Attribute newly observed 429 event to the currently active account
            byEmail[normalizedEmail] = detected;
            delete elapsedByEmail[normalizedEmail];
            lastAttributedEventMs = detected.detectedAtMs;
            lastAttributedEmail = normalizedEmail;
            dirty = true;
        } else if (lastAttributedEmail === normalizedEmail) {
            byEmail[normalizedEmail] = detected;
        }
    }

    if (dirty) {
        await context.globalState.update(IMAGE_QUOTA_STATE_KEY, {
            byEmail,
            elapsedByEmail,
            lastAttributedEventMs,
            lastAttributedEmail,
        } as StoredImageQuotaState & { elapsedByEmail: Record<string, boolean> });
    }

    const activeEvent = byEmail[normalizedEmail];
    const isRateLimited = Boolean(activeEvent && activeEvent.resetAtMs > now);
    const cooldownElapsed = !isRateLimited && Boolean(elapsedByEmail[normalizedEmail]);

    // Attach directly inside the Gemini Models group (right below Weekly and 5h)
    const geminiIdx = snapshot.groups.findIndex(g => {
        const name = String(g.displayName || "").toLowerCase();
        return name.includes("gemini") && name.includes("model");
    });
    const fallbackGeminiIdx =
        geminiIdx >= 0
            ? geminiIdx
            : snapshot.groups.findIndex(g => String(g.displayName || "").toLowerCase().includes("gemini"));

    const targetGroupName =
        fallbackGeminiIdx >= 0
            ? snapshot.groups[fallbackGeminiIdx].displayName || "Gemini Models"
            : "Gemini Models";

    const imageBucket: AntigravityQuotaSummaryBucket = {
        bucketId: "image-generator-429",
        displayName: "Image Generator",
        groupDisplayName: targetGroupName,
        description: isRateLimited
            ? "Rate-limited (HTTP 429) — auto-detected from recent image generation"
            : cooldownElapsed
                ? "Cooldown elapsed — ready to retry"
                : "Not tested yet — status updates automatically if a 429 limit occurs",
        window: "image-generator",
        remainingFraction: isRateLimited ? 0 : cooldownElapsed ? 1 : undefined,
        resetTime: isRateLimited ? activeEvent!.resetTime : undefined,
    };

    let updatedGroups: AntigravityQuotaSummaryGroup[];
    if (fallbackGeminiIdx >= 0) {
        updatedGroups = snapshot.groups.map((g, idx) =>
            idx === fallbackGeminiIdx
                ? { ...g, buckets: [...g.buckets, imageBucket] }
                : g,
        );
    } else {
        updatedGroups = [
            ...snapshot.groups,
            {
                displayName: targetGroupName,
                buckets: [imageBucket],
            },
        ];
    }

    return {
        ...snapshot,
        groups: updatedGroups,
        buckets: [...snapshot.buckets, imageBucket],
    };
}
