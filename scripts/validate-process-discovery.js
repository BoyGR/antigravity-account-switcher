const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(
    path.resolve(__dirname, "../src/antigravity/posix-process-list.ts"),
    "utf8",
);
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const context = { exports: {}, process };
vm.runInNewContext(outputText, context);
const { getPosixProcessListArgs } = context.exports;

for (const columns of ["pid,command", "pid,ppid,command"]) {
    assert.deepEqual(Array.from(getPosixProcessListArgs(columns, "linux", () => 1001)),
        ["-u", "1001", "-o", columns]);
    assert.deepEqual(Array.from(getPosixProcessListArgs(columns, "linux", () => 0)),
        ["-u", "0", "-o", columns]);
    assert.deepEqual(Array.from(getPosixProcessListArgs(columns, "darwin", () => {
        throw new Error("UID lookup should not run on macOS");
    })), ["-eo", columns]);
}

for (const uid of [
    undefined,
    null,
    "1001",
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER,
]) {
    assert.throws(() => getPosixProcessListArgs("pid,command", "linux", () => uid),
        /Unable to determine effective UID/);
}

// Exercise the actual Linux ps selector without reading command lines or tokens.
if (process.platform === "linux") {
    const uid = process.geteuid();
    const output = execFileSync("ps", Array.from(getPosixProcessListArgs("euid")), {
        encoding: "utf8",
        timeout: 5000,
    });
    const rows = output.trim().split(/\r?\n/).slice(1);
    assert.ok(rows.length > 0, "Expected at least one process for the effective UID");
    for (const row of rows) {
        assert.equal(row.trim(), String(uid));
    }
}

console.log("Process discovery UID validation passed.");

