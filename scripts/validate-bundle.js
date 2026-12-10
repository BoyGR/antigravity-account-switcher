const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");
const bundlePath = path.join(rootDir, "dist", "extension.js");

if (!fs.existsSync(bundlePath)) {
    throw new Error(`Missing bundle at ${bundlePath}. Run "npm run compile" first.`);
}

// 1. Validate generated JS syntax
execFileSync(process.execPath, ["--check", bundlePath], { stdio: "inherit" });

const bundleText = fs.readFileSync(bundlePath, "utf8");

// 2. Guard against unescaped single quotes inside PowerShell single-quoted regex literals
assert.ok(
    !bundleText.includes("--csrf_token[\\\\s=]+([^\\\\s\"']+)"),
    "Found unescaped single quote inside PowerShell regex literal in dist/extension.js",
);
assert.ok(
    bundleText.includes("--csrf_token[\\\\s=]+(\\\\S+)"),
    "Expected safe --csrf_token[\\\\s=]+(\\\\S+) PowerShell regex in dist/extension.js",
);

// 3. On Windows, verify PowerShell 5.1 parser accepts our process-discovery query syntax
if (process.platform === "win32") {
    const psSample = [
        "$processes = @(",
        "    Get-CimInstance Win32_Process |",
        "        Where-Object {",
        "            ($_.Name -ieq 'agy.exe' -and $_.CommandLine -match '(?i)--hub(?:\\s|$)') -or",
        "            ($_.Name -match '(?i)^language_server(?:\\.exe|_|\\b)' -and $_.CommandLine -match '(?i)--csrf_token[\\s=]+(\\S+)')",
        "        } |",
        "        Select-Object ProcessId, ParentProcessId, ExecutablePath, CommandLine",
        ")",
    ].join("\n");

    const psCheck = [
        "$errors = $null",
        "$tokens = $null",
        `[void][System.Management.Automation.Language.Parser]::ParseInput(@'\n${psSample}\n'@, [ref]$tokens, [ref]$errors)`,
        "if ($errors -and $errors.Count -gt 0) { $errors | ForEach-Object { Write-Error $_.Message }; exit 1 }",
    ].join("; ");

    execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", psCheck], {
        stdio: "inherit",
    });
}

console.log("Bundle validation passed (JS syntax + PowerShell 5.1 parser check).");
