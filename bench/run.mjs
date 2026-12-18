import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { createFixtureServer, TASKS } from "./fixture-server.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");
const CLI = join(REPO, "bin", "ego-goal.mjs");

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const runs = Number(arg("runs", "5"));
const steps = Number(arg("steps", "10"));
const taskIds = arg("tasks", "all");
const armNames = arg("arms", "decision,direct").split(",");
const decisionModel = arg("decision-model", "typesafe/jev-1.16");
const directModel = arg("direct-model", "openai/gpt-4o-mini");
const timeoutMs = Number(arg("timeout-ms", "120000"));
const keyFile = arg("key-file", join(homedir(), ".config", "ego-lite-decision", "openrouter.key"));
const outFile = resolve(arg("out", join(__dirname, "results.json")));
const selectedTasks = taskIds === "all" ? TASKS : TASKS.filter((t) => taskIds.split(",").includes(t.id));

const ARMS = {
  decision: { provider: "openrouter", model: decisionModel },
  direct: { provider: "openai-compatible", model: directModel },
};

const priceTable = await fetch("https://openrouter.ai/api/v1/models")
  .then((r) => r.json())
  .then((data) => {
    const map = {};
    for (const m of data?.data || []) map[m.id] = m.pricing || null;
    return map;
  })
  .catch(() => ({}));
function priceFor(model) {
  return priceTable[model] || priceTable[model.replace(/-\d{8}$/, "")] || null;
}

function runGoal(task, arm, baseUrl, tmpDir, runIndex) {
  return new Promise(async (resolveRun) => {
    const outPath = join(tmpDir, `${task.id}-${arm}-${runIndex}.json`);
    const args = [
      CLI,
      "--goal", task.goal,
      "--url", baseUrl + task.path,
      "--until", task.until,
      ...(task.texts || []).flatMap((t) => ["--text", t]),
      "--steps", String(steps),
      "--provider", ARMS[arm].provider,
      "--model", ARMS[arm].model,
      "--base-url", "https://openrouter.ai/api/v1",
      "--key-file", keyFile,
      "--fresh",
      "--close",
      "--no-cache",
      "--json-out", outPath,
    ];
    const started = Date.now();
    const child = spawn(process.execPath, args, { cwd: REPO, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; });
    const timer = setTimeout(() => { try { child.kill(); } catch {} }, timeoutMs);
    child.on("close", async (code) => {
      clearTimeout(timer);
      const wallMs = Date.now() - started;
      let result = null;
      try { result = JSON.parse(await readFile(outPath, "utf8")); } catch {}
      await rm(outPath, { force: true }).catch(() => {});
      const finalUrl = result?.finalPage?.url || "";
      const finalText = result?.finalPage?.text || "";
      const haystack = finalUrl + "\n" + finalText;
      const urlOk = finalUrl.includes(task.until);
      const checksOk = (task.checks || []).every((needle) => haystack.includes(needle));
      const success = Boolean(result?.success && urlOk && checksOk);
      const usage = result?.usage || null;
      const price = priceFor(ARMS[arm].model);
      let costUsd = null;
      const historyCost = Array.isArray(result?.history)
        ? result.history.reduce((s, h) => s + (Number(h?.serverUsage?.cost) || 0), 0)
        : 0;
      if (historyCost > 0) {
        costUsd = historyCost;
      } else if (usage && price) {
        const pin = Number(price.prompt || 0);
        const pout = Number(price.completion || 0);
        costUsd = (usage.input_tokens || 0) * pin + (usage.output_tokens || 0) * pout;
      }
      resolveRun({
        task: task.id,
        arm,
        run: runIndex,
        model: ARMS[arm].model,
        success,
        exitCode: code,
        wallMs,
        steps: result?.steps ?? null,
        reason: result?.reason ?? null,
        error: result?.error ? String(result.error).slice(0, 300) : null,
        url: finalUrl,
        urlOk,
        checksOk,
        usage,
        phases: result?.phases || null,
        serverModels: result?.serverModels || null,
        actions: Array.isArray(result?.history)
          ? result.history.map((h) => ({
              action: h.action,
              target: h.target || null,
              targetLabel: h.targetLabel || null,
              text: h.text || null,
              error: h.error || null,
              urlAfter: h.urlAfter || null,
              progressed: h.progressed ?? null,
            }))
          : [],
        costUsd,
        stdoutTail: success ? undefined : stdout.slice(-300),
        stderrTail: stderr ? stderr.slice(-300) : undefined,
      });
    });
  });
}

function median(values) {
  const v = values.filter((x) => typeof x === "number").sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

const { server, baseUrl } = await createFixtureServer();
const tmpDir = join(__dirname, "tmp");
await mkdir(tmpDir, { recursive: true });
const results = [];
console.log(`Benchmark: ${selectedTasks.length} tasks x ${runs} runs x ${armNames.length} arms, steps=${steps}`);
for (let r = 0; r < runs; r += 1) {
  for (const task of selectedTasks) {
    const order = r % 2 === 0 ? armNames : [...armNames].reverse();
    for (const arm of order) {
      const res = await runGoal(task, arm, baseUrl, tmpDir, r);
      results.push(res);
      console.log(`${arm.padEnd(8)} ${task.id.padEnd(12)} run ${r + 1}: ${res.success ? "PASS" : "FAIL"} ${res.wallMs}ms steps=${res.steps ?? "-"} reason=${res.reason ?? "-"}`);
    }
  }
}
server.close();

const arms = {};
for (const arm of armNames) {
  const rows = results.filter((x) => x.arm === arm);
  const passed = rows.filter((x) => x.success);
  const wall = passed.map((x) => x.wallMs);
  const allWall = rows.map((x) => x.wallMs);
  const tokensIn = rows.reduce((s, x) => s + (x.usage?.input_tokens || 0), 0);
  const tokensOut = rows.reduce((s, x) => s + (x.usage?.output_tokens || 0), 0);
  const cost = rows.reduce((s, x) => s + (x.costUsd || 0), 0);
  const decideMs = rows.reduce((s, x) => s + (x.phases?.decideMs || 0), 0);
  arms[arm] = {
    runs: rows.length,
    passed: passed.length,
    successRate: rows.length ? passed.length / rows.length : 0,
    medianWallMsPassed: median(wall),
    medianWallMsAll: median(allWall),
    totalInputTokens: tokensIn,
    totalOutputTokens: tokensOut,
    totalCostUsd: cost,
    avgDecideMs: rows.length ? decideMs / rows.length : null,
    model: ARMS[arm].model,
  };
}
const summary = { generatedAt: new Date().toISOString(), runs, steps, tasks: selectedTasks.map((t) => t.id), arms, results };
await writeFile(outFile, JSON.stringify(summary, null, 2));
console.log("\n=== SUMMARY ===");
console.log(JSON.stringify(arms, null, 2));
if (arms.decision && arms.direct && arms.decision.medianWallMsPassed && arms.direct.medianWallMsPassed) {
  console.log("median wall speedup (direct/decision, passed runs): " + (arms.direct.medianWallMsPassed / arms.decision.medianWallMsPassed).toFixed(2) + "x");
}
console.log("written: " + outFile);
