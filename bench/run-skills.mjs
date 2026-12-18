import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { createFixtureServer, TASKS } from "./fixture-server.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, "..");

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const runs = Number(arg("runs", "1"));
const taskIds = arg("tasks", "all");
const armNames = arg("arms", "decision,direct").split(",");
const model = arg("model", "codexplus/group/deepseek");
const timeoutMs = Number(arg("timeout-ms", "240000"));
const outFile = resolve(arg("out", join(__dirname, "results-skills.json")));
const workDir = arg("workdir", join(homedir(), "AppData", "Local", "Temp", "opencode-ego-bench"));
const opencodeExe = arg("opencode", join(homedir(), "AppData", "Roaming", "npm", "node_modules", "@opencode", "cli", "bin", "opencode.exe"));
const selectedTasks = taskIds === "all" ? TASKS : TASKS.filter((t) => taskIds.split(",").includes(t.id));

function buildPrompt(task, arm, baseUrl) {
  const skillLine = arm === "decision"
    ? "Use only the ego-decision skill for this task. Do not use the ego-browser skill directly, do not write ego-browser scripts, and do not use any other browser tool."
    : "Use only the ego-browser skill for this task. Do not use the ego-decision skill, do not run ego-goal, and do not use any other browser tool.";
  const lines = [
    skillLine,
    "",
    "Goal: " + task.goal,
    "Start URL: " + baseUrl + task.path,
    'Success check: final URL contains "' + task.until + '".',
  ];
  if (task.texts?.length) lines.push("Typed text values (in order): " + task.texts.map((t) => JSON.stringify(t)).join(", ") + ".");
  if (task.answerContains) lines.push("Include the code/token shown on the final page in your answer.");
  lines.push("", "Report the final URL and whether the task succeeded.");
  return lines.join("\n");
}

function runOpenCode(task, arm, baseUrl, runIndex) {
  return new Promise((resolveRun) => {
    const prompt = buildPrompt(task, arm, baseUrl);
    const started = Date.now();
    const args = [
      "run", "--format", "json", "--auto", "--archived",
      "--model", model,
      "--title", `ego-bench ${arm} ${task.id} ${runIndex}`,
      prompt,
    ];
    const child = spawn(opencodeExe, args, { cwd: workDir, shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }); } catch {}
      try { child.kill(); } catch {}
    }, timeoutMs);
    child.on("close", (code) => {
      clearTimeout(timer);
      const wallMs = Date.now() - started;
      const events = [];
      for (const line of stdout.split(/\r?\n/)) {
        const s = line.trim();
        if (!s.startsWith("{")) continue;
        try { events.push(JSON.parse(s)); } catch {}
      }
      const steps = events.filter((e) => e.type === "step_finish");
      const tools = events.filter((e) => e.type === "tool_use");
      const texts = events.filter((e) => e.type === "text").map((e) => e.part?.text || "");
      const finalText = texts.join("\n");
      const tokens = { input: 0, output: 0, reasoning: 0, cacheRead: 0 };
      let cost = 0;
      for (const s of steps) {
        const t = s.part?.tokens || {};
        tokens.input += t.input || 0;
        tokens.output += t.output || 0;
        tokens.reasoning += t.reasoning || 0;
        tokens.cacheRead += t.cache?.read || 0;
        cost += Number(s.part?.cost) || 0;
      }
      resolveRun({
        task: task.id,
        arm,
        run: runIndex,
        model,
        exitCode: code,
        timedOut,
        wallMs,
        steps: steps.length,
        toolCalls: tools.length,
        toolNames: tools.map((t) => t.part?.tool).filter(Boolean),
        tokens,
        costUsd: cost,
        finalText: finalText.slice(-1500),
        stderrTail: stderr ? stderr.slice(-500) : undefined,
      });
    });
  });
}

function median(values) {
  const v = values.filter((x) => typeof x === "number").sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
function mean(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

const { server, baseUrl, requests } = await createFixtureServer();
await mkdir(workDir, { recursive: true });
await mkdir(dirname(outFile), { recursive: true });
const results = [];
console.log(`Skill benchmark: ${selectedTasks.length} tasks x ${runs} runs x ${armNames.length} arms, model=${model}`);
for (let r = 0; r < runs; r += 1) {
  for (const task of selectedTasks) {
    const order = r % 2 === 0 ? armNames : [...armNames].reverse();
    for (const arm of order) {
      requests.length = 0;
      const res = await runOpenCode(task, arm, baseUrl, r);
      const reqs = [...requests];
      const requestOk = (task.mustRequest || [task.until]).every((needle) => reqs.some((u) => u.includes(needle)));
      const answerOk = !task.answerContains || res.finalText.includes(task.answerContains);
      const success = Boolean(requestOk && answerOk && !res.timedOut && res.exitCode === 0);
      res.success = success;
      res.requestOk = requestOk;
      res.answerOk = answerOk;
      res.requests = reqs.slice(0, 40);
      results.push(res);
      console.log(`${arm.padEnd(8)} ${task.id.padEnd(12)} run ${r + 1}: ${success ? "PASS" : "FAIL"} ${res.wallMs}ms steps=${res.steps} tools=${res.toolCalls} tokens=${res.tokens.input + res.tokens.output + res.tokens.reasoning}`);
    }
  }
}
server.close();

const arms = {};
for (const arm of armNames) {
  const rows = results.filter((x) => x.arm === arm);
  const passed = rows.filter((x) => x.success);
  const wall = passed.map((x) => x.wallMs);
  arms[arm] = {
    model,
    runs: rows.length,
    passed: passed.length,
    successRate: rows.length ? passed.length / rows.length : 0,
    medianWallMsPassed: median(wall),
    medianWallMsAll: median(rows.map((x) => x.wallMs)),
    meanWallMsPassed: mean(wall),
    medianSteps: median(rows.map((x) => x.steps)),
    meanSteps: mean(rows.map((x) => x.steps)),
    meanToolCalls: mean(rows.map((x) => x.toolCalls)),
    totalInputTokens: rows.reduce((s, x) => s + x.tokens.input, 0),
    totalOutputTokens: rows.reduce((s, x) => s + x.tokens.output, 0),
    totalReasoningTokens: rows.reduce((s, x) => s + x.tokens.reasoning, 0),
    totalCacheReadTokens: rows.reduce((s, x) => s + x.tokens.cacheRead, 0),
    totalCostUsd: rows.reduce((s, x) => s + (x.costUsd || 0), 0),
  };
}
const summary = { generatedAt: new Date().toISOString(), runs, model, tasks: selectedTasks.map((t) => t.id), arms, results };
await writeFile(outFile, JSON.stringify(summary, null, 2));
console.log("\n=== SUMMARY ===");
console.log(JSON.stringify(arms, null, 2));
if (arms.decision?.medianWallMsPassed && arms.direct?.medianWallMsPassed) {
  console.log("median wall speedup (direct/decision, passed): " + (arms.direct.medianWallMsPassed / arms.decision.medianWallMsPassed).toFixed(2) + "x");
}
console.log("written: " + outFile);
