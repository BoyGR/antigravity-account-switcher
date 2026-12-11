/**
 * On shared Linux hosts, only enumerate processes owned by the effective UID
 * of this extension host. Preserve the existing listing on other POSIX systems.
 */
export function getPosixProcessListArgs(
    columns: string,
    platform: NodeJS.Platform = process.platform,
    getEffectiveUid: () => number | undefined = () => process.geteuid?.(),
): string[] {
    if (platform !== 'linux') {
        return ['-eo', columns];
    }

    const uid = getEffectiveUid();
    if (
        typeof uid !== 'number' ||
        !Number.isInteger(uid) ||
        uid < 0 ||
        uid > 0xffffffff
    ) {
        throw new Error('Unable to determine effective UID for Linux process discovery.');
    }

    return ['-u', String(uid), '-o', columns];
}

