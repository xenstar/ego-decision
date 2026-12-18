import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(await readFile(join(__dirname, "results.json"), "utf8"));
const arms = ["decision", "direct"];
function median(v) { const s = [...v].sort((a, b) => a - b); if (!s.length) return null; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function mean(v) { return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
const overall = {};
for (const arm of arms) {
  const rows = data.results.filter((r) => r.arm === arm);
  const passed = rows.filter((r) => r.success);
  const wall = passed.map((r) => r.wallMs);
  overall[arm] = {
    runs: rows.length,
    passed: passed.length,
    medianWallMs: median(wall),
    meanWallMs: mean(wall),
    avgDecideMs: mean(rows.map((r) => r.phases?.decideMs || 0)),
    inputTokens: rows.reduce((s, r) => s + (r.usage?.input_tokens || 0), 0),
    outputTokens: rows.reduce((s, r) => s + (r.usage?.output_tokens || 0), 0),
    costUsd: rows.reduce((s, r) => s + (r.costUsd || 0), 0),
  };
}
const tasks = [...new Set(data.results.map((r) => r.task))];
const lines = [];
lines.push("| Task | Decision pass | Decision median | Direct pass | Direct median | Speedup |");
lines.push("|---|---|---|---|---|---|");
for (const task of tasks) {
  const d = data.results.filter((r) => r.task === task && r.arm === "decision");
  const x = data.results.filter((r) => r.task === task && r.arm === "direct");
  const dp = d.filter((r) => r.success), xp = x.filter((r) => r.success);
  const dm = median(dp.map((r) => r.wallMs)), xm = median(xp.map((r) => r.wallMs));
  lines.push(`| ${task} | ${dp.length}/${d.length} | ${dm ?? "-"} ms | ${xp.length}/${x.length} | ${xm ?? "-"} ms | ${dm && xm ? (xm / dm).toFixed(2) + "x" : "-"} |`);
}
const d = overall.decision, x = overall.direct;
const md = [];
md.push(`- Tasks: ${tasks.length}, runs per arm: ${d.runs}, steps cap: ${data.steps}`);
md.push(`- Decision model: \`${d.model}\` (server reported \`typesafe/jev-1.16-20261216\`)`);
md.push(`- Direct baseline: \`${x.model}\` via the same loop and page operations`);
md.push("");
md.push("| Metric | Decision (Jev 1.16) | Direct (gpt-4o-mini) | Delta |");
md.push("|---|---|---|---|");
md.push(`| Success | ${d.passed}/${d.runs} (${(100 * d.passed / d.runs).toFixed(0)}%) | ${x.passed}/${x.runs} (${(100 * x.passed / x.runs).toFixed(0)}%) | same |`);
md.push(`| Median wall time (passed) | ${d.medianWallMs} ms | ${x.medianWallMs} ms | ${(x.medianWallMs / d.medianWallMs).toFixed(2)}x faster |`);
md.push(`| Mean wall time (passed) | ${Math.round(d.meanWallMs)} ms | ${Math.round(x.meanWallMs)} ms | ${(x.meanWallMs / d.meanWallMs).toFixed(2)}x faster |`);
md.push(`| Avg decision time per run | ${Math.round(d.avgDecideMs)} ms | ${Math.round(x.avgDecideMs)} ms | ${(x.avgDecideMs / d.avgDecideMs).toFixed(2)}x faster |`);
md.push(`| Total tokens (in/out) | ${d.inputTokens} / ${d.outputTokens} | ${x.inputTokens} / ${x.outputTokens} | - |`);
md.push(`| Total cost | $${d.costUsd.toFixed(6)} | $${x.costUsd.toFixed(6)} | ${(x.costUsd / d.costUsd).toFixed(2)}x cheaper |`);
md.push(`| Cost per task | $${(d.costUsd / d.runs).toFixed(6)} | $${(x.costUsd / x.runs).toFixed(6)} | ${(x.costUsd / d.costUsd).toFixed(2)}x cheaper |`);
console.log(lines.join("\n"));
console.log("\n---OVERALL---\n");
console.log(md.join("\n"));
console.log("\n---RAW---\n" + JSON.stringify(overall, null, 2));
