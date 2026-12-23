import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { applyBootstrapClassification, classifyRuntimeFailure } from "../lib/runtime-failure.mjs";

test("classifies the ego_cli bootstrap connection failure as sandbox_blocked", () => {
  const failure = classifyRuntimeFailure({
    exitCode: 5,
    stdout: "",
    stderr: "Failed to connect to ego_cli bootstrap\nAgent note: ego-browser cannot connect to the ego_cli bootstrap from the default agent sandbox.",
  });
  assert.equal(failure.success, false);
  assert.equal(failure.reason, "sandbox_blocked");
  assert.equal(failure.exitCode, 5);
  assert.match(failure.remediation, /Full Access/);
  assert.match(failure.remediation, /Do not fall back to computer use/);
});

test("keeps other empty runtime exits as runtime_failed", () => {
  const failure = classifyRuntimeFailure({ exitCode: 3, stderr: "unexpected crash" });
  assert.equal(failure.reason, "runtime_failed");
  assert.equal(failure.exitCode, 3);
  assert.equal(failure.remediation, undefined);
});

test("classifies a structured result that reports the bootstrap failure", () => {
  const result = { success: false, reason: "exception", error: "Failed to connect to ego_cli bootstrap" };
  const classified = applyBootstrapClassification(result);
  assert.equal(classified.reason, "sandbox_blocked");
  assert.match(classified.remediation, /Full Access/);
  assert.equal(result.reason, "exception");
});

test("CLI exits 5 and writes sandbox_blocked JSON when the bootstrap fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ego-goal-bootstrap-"));
  try {
    await writeFile(
      join(dir, "nodejs"),
      'process.stderr.write("Failed to connect to ego_cli bootstrap\\n"); process.exit(5);',
      "utf8",
    );
    await writeFile(join(dir, "key.txt"), "dummy-key", "utf8");
    const outPath = join(dir, "out.json");
    const cli = fileURLToPath(new URL("../bin/ego-goal.mjs", import.meta.url));
    const result = spawnSync(
      process.execPath,
      [cli, "--goal", "test", "--ego-bin", process.execPath, "--key-file", join(dir, "key.txt"), "--json-out", outPath],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(result.status, 5, result.stderr);
    const output = JSON.parse(await readFile(outPath, "utf8"));
    assert.equal(output.success, false);
    assert.equal(output.reason, "sandbox_blocked");
    assert.equal(output.exitCode, 5);
    assert.match(output.remediation, /Full Access/);
    assert.match(output.error, /ego_cli bootstrap/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
