#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { applyBootstrapClassification, classifyRuntimeFailure } from "../lib/runtime-failure.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ENGINE = resolve(__dirname, "..", "decider-loop.mjs");
const CONFIG_PATH = join(homedir(), ".config", "ego-lite-decision", "config.json");

function usage() {
  return [
    "ego-goal — run a multi-step Ego Lite goal through a decision model",
    "",
    "Usage:",
    "  node bin/ego-goal.mjs --goal <text> [options]",
    "",
    "Options:",
    "  --goal <text>          Goal to complete in the browser (required)",
    "  --url <url>            Starting URL",
    "  --until <substring>    Success check: final URL must contain this substring",
    "  --text <value>         Text value to use for TYPE_TEXT (repeatable)",
    "  --steps <n>            Maximum steps (default: 10)",
    "  --provider <name>      openrouter | typesafe | openai-compatible (default: openrouter)",
    "  --model <id>           Decision model ID (default depends on provider)",
    "  --base-url <url>       Override provider API base URL",
    "  --key-file <path>      File containing the API key",
    "  --env-key              Allow reading OPENROUTER_API_KEY/TYPESAFE_API_KEY from the parent environment",
    "  --sdk-path <path>      Absolute path to ego-browser dist/out/index.js",
    "  --config <path>        JSON config file (default: ~/.config/ego-lite-decision/config.json)",
    "  --ego-bin <path>       ego-browser executable (default: ego-browser)",
    "  --space <name-or-id>   TaskSpace to reuse or create (default: ego-goal)",
    "  --tab <label>          Select a specific tab in the reused TaskSpace (for example p2)",
    "  --json-out <path>      Write the full result JSON to a file",
    "  --wait-for-text <text> Wait for this text before final capture",
    "  --wait-for-selector <css> Wait for this selector before final capture",
    "  --wait-timeout-ms <ms> Wait timeout (default: 8000)",
    "  --fresh                Create a new unique TaskSpace instead of reusing ego-goal",
    "  --close                Close all pages after finishing (default: finish and keep tabs open)",
    "  --keep-space           Debug only: leave the TaskSpace active so the animation keeps running",
    "  --no-cache             Disable action cache",
    "  --batch                Enable multi-action batch decisions (default: off)",
    "  --no-batch             Disable batch decisions (default)",
    "  --visual-fallback      Enable Canvas/SVG visual fallback (default: off)",
    "  --no-visual-fallback   Disable visual fallback (default)",
    "  --help                 Show this help",
    "",
    "The API key is never printed. It is passed to the Ego runtime through a temporary config file.",
  ].join("\n");
}

function parseArgs(argv) {
  const out = { texts: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") out.help = true;
    else if (arg === "--keep-space") out.keepSpace = true;
    else if (arg === "--fresh") out.fresh = true;
    else if (arg === "--close") out.close = true;
    else if (arg === "--env-key") out["env-key"] = true;
    else if (arg === "--no-cache") out.cache = false;
    else if (arg === "--batch") out.batch = true;
    else if (arg === "--no-batch") out.batch = false;
    else if (arg === "--visual-fallback") out.visualFallback = true;
    else if (arg === "--no-visual-fallback") out.visualFallback = false;
    else if (arg === "--text") out.texts.push(argv[++i]);
    else if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = argv[++i];
      if (value === undefined) throw new Error("Missing value for " + arg);
      out[key] = value;
    } else {
      throw new Error("Unexpected argument: " + arg);
    }
  }
  return out;
}

async function loadJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return {};
    throw new Error("Could not read config " + path + ": " + error.message);
  }
}

async function readKeyFile(path) {
  const expanded = String(path).replace(/^~(?=\/|$)/, homedir());
  const text = await readFile(expanded, "utf8");
  const line = text.split(/\r?\n/).map((v) => v.trim()).find(Boolean);
  if (!line) throw new Error("Key file is empty: " + expanded);
  return line.replace(/^["']|["']$/g, "");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return 0;
  }
  if (!args.goal) throw new Error("--goal is required");

  const configPath = args.config || CONFIG_PATH;
  const config = await loadJson(configPath);
  const provider = args.provider || config.provider || "openrouter";
  const defaults = provider === "typesafe"
    ? { baseUrl: "https://api.typesafe.ai/v1", model: "jev-1.16.0" }
    : provider === "openai-compatible"
      ? { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" }
      : { baseUrl: "https://openrouter.ai/api/v1", model: "typesafe/jev-1.16" };
  const model = args.model || config.model || defaults.model;
  const baseUrl = args["base-url"] || config.baseUrl || defaults.baseUrl;
  const keyFile = args["key-file"] || config.keyFile;
  const sdkPath = args["sdk-path"] || config.sdkPath;
  const expandHome = (p) => String(p).replace(/^~(?=\/|$)/, homedir());
  const egoBin = args["ego-bin"] || config.egoBin || "ego-browser";
  const steps = Number(args.steps || config.steps || 10);
  if (!Number.isInteger(steps) || steps < 1) throw new Error("--steps must be a positive integer");

  const deciderKind = provider === "typesafe" ? "systemone" : provider === "openai-compatible" ? "openai-compatible" : "openrouter-decisions";
  const deciderConfig = { kind: deciderKind, baseUrl, model };
  if (keyFile) deciderConfig.apiKeyFile = expandHome(keyFile);
  else if (args["env-key"] || config.envKey) {
    const envKey = provider === "typesafe" ? process.env.TYPESAFE_API_KEY : process.env.OPENROUTER_API_KEY;
    if (!envKey) throw new Error("No API key in the parent environment for " + provider);
    deciderConfig.apiKey = envKey;
  } else {
    throw new Error("No API key: pass --key-file or set config.keyFile (use --env-key only for an explicitly approved key)");
  }

  if (deciderConfig.apiKeyFile) await readKeyFile(deciderConfig.apiKeyFile);

  const tempDir = await mkdtemp(join(tmpdir(), "ego-goal-"));
  const resultFile = join(tempDir, "result.json");
  const configFile = join(tempDir, "config.json");
  const space = args.space || config.space || (args.fresh ? "ego-goal-" + process.pid + "-" + Date.now() : "ego-goal");
  const cfg = {
    goal: args.goal,
    url: args.url || config.url || null,
    until: args.until || config.until || null,
    steps,
    texts: args.texts,
    space,
    tab: args.tab || config.tab || null,
    waitForText: args["wait-for-text"] || config.waitForText || null,
    waitForSelector: args["wait-for-selector"] || config.waitForSelector || null,
    waitTimeoutMs: Number(args["wait-timeout-ms"] || config.waitTimeoutMs || 8000),
    reuseSpace: !args.fresh,
    closeOnSuccess: Boolean(args.close || config.close),
    keepSpace: Boolean(args.keepSpace),
    cache: args.cache ?? config.cache ?? true,
    batch: args.batch ?? config.batch ?? false,
    visualFallback: args.visualFallback ?? config.visualFallback ?? false,
    deciderConfig,
    resultFile,
  };
  await writeFile(configFile, JSON.stringify(cfg, null, 2));

  const engineUrl = pathToFileURL(ENGINE).href;
  const script = `
const { readFile, writeFile } = await import("node:fs/promises");
const { runJevAutonomousLoop, renderJevSummary } = await import(${JSON.stringify(engineUrl)});
const cfg = JSON.parse(await readFile(${JSON.stringify(configFile)}, "utf8"));
let task;
let page;
let result;
let failure = null;
let existing = null;
try {
  if (cfg.reuseSpace) {
    try {
      const spaces = await listTaskSpaces();
      existing = spaces.find((s) => String(s.id) === String(cfg.space) || s.name === cfg.space) || null;
    } catch {}
  }
  if (existing) {
    try {
      if (existing.ownership === "agent") task = await useTaskSpace(existing.name || existing.id);
      else if (existing.ownership === "agentDelegatedToUser") task = await takeOverTaskSpace(existing.name || existing.id);
      else if (existing.ownership === "user") task = await claimTaskSpace(existing.name || existing.id);
      else task = await useTaskSpace(existing.name || existing.id);
    } catch { task = null; }
  }
  if (!task) task = await createTaskSpace(cfg.space);
  let activePage;
  if (existing) {
    const tabs = await task.tabs();
    const active = tabs.find((t) => t.active) || tabs[0];
    activePage = active && active.label ? task.page(active.label) : task.page("p1");
  } else {
    activePage = task.page("p1");
  }
  if (cfg.tab) {
    const tabs = await task.tabs();
    const match = tabs.find((t) => t.label === cfg.tab);
    if (!match) throw new Error("Tab not found: " + cfg.tab);
    activePage = task.page(match.label);
    console.log("[ego-goal] selected tab " + match.label);
  }
  const tabLabels = async () => {
    try { return (await task.tabs()).map((t) => t.label).filter(Boolean); } catch { return null; }
  };
  const tabStack = [];
  page = new Proxy({}, {
    get(_target, prop) {
      if (prop === "goBack") {
        return async () => {
          if (tabStack.length) {
            activePage = tabStack.pop();
            console.log("[ego-goal] switched back to previous tab");
            return;
          }
          if (typeof activePage.goBack === "function") return activePage.goBack();
          throw new Error("No previous tab or page history to go back to");
        };
      }
      if (prop === "closeTab") {
        return async () => {
          const closing = activePage;
          const label = closing.label;
          try { await closing.close(); } catch {}
          if (tabStack.length) {
            activePage = tabStack.pop();
            console.log("[ego-goal] closed tab and switched to previous tab");
            return;
          }
          const tabs = await task.tabs().catch(() => []);
          const next = tabs.find((t) => t.label && t.label !== label) || tabs[0];
          if (next && next.label) activePage = task.page(next.label);
        };
      }
      if (prop === "nextTab" || prop === "prevTab") {
        const dir = prop === "nextTab" ? 1 : -1;
        return async () => {
          const tabs = await task.tabs();
          const labels = tabs.map((t) => t.label).filter(Boolean);
          if (!labels.length) return;
          const current = activePage.label;
          const idx = labels.indexOf(current);
          const nextLabel = labels[(idx + dir + labels.length) % labels.length];
          if (nextLabel && nextLabel !== current) {
            activePage = task.page(nextLabel);
            console.log("[ego-goal] switched to tab " + nextLabel);
          }
        };
      }
      const value = activePage[prop];
      if (typeof value !== "function") return value;
      return async (...args) => {
        const isClick = prop === "click" || prop === "press" || (prop === "cdp" && args[0] === "Input.dispatchMouseEvent" && args[1] && args[1].type === "mouseReleased");
        const before = isClick ? await tabLabels() : null;
        const result = await value.apply(activePage, args);
        if (isClick && before) {
          await new Promise((r) => setTimeout(r, 400));
          const after = await tabLabels();
          const newLabel = after && after.find((label) => !before.includes(label));
          if (newLabel) {
            tabStack.push(activePage);
            activePage = task.page(newLabel);
            console.log("[ego-goal] followed new tab " + newLabel);
            try { await activePage.waitForLoadState("domcontentloaded", { timeout: 5000 }); } catch {}
          }
        }
        return result;
      };
    },
    set(_target, prop, value) { activePage[prop] = value; return true; },
  });
  if (cfg.url) {
    await page.goto(cfg.url, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForTimeout(800);
  }
  result = await runJevAutonomousLoop(page, cfg.goal, {
    maxSteps: cfg.steps,
    text: cfg.texts,
    deciderConfig: cfg.deciderConfig,
    cache: cfg.cache,
    batch: cfg.batch,
    visualFallback: cfg.visualFallback,
    check: cfg.until ? async (p) => (await p.url()).includes(cfg.until) : undefined,
  });
  if (cfg.waitForSelector) {
    try { await page.waitForSelector(cfg.waitForSelector, { timeout: cfg.waitTimeoutMs }); }
    catch (err) { result.waitError = "selector: " + String(err?.message || err); }
  }
  if (cfg.waitForText) {
    try { await page.waitForFunction((needle) => (document.body?.innerText || "").includes(needle), cfg.waitForText, { timeout: cfg.waitTimeoutMs }); }
    catch (err) { result.waitError = "text: " + String(err?.message || err); }
  }
  console.log(renderJevSummary(result));
} catch (error) {
  failure = String(error?.stack || error);
} finally {
  const permissionPrompt = /permission prompt|local network access|user now controls|takeOverTaskSpace/i.test(failure || "");
  const final = result || { success: false, reason: permissionPrompt ? "needs_user" : "exception", error: failure };
  if (permissionPrompt) { final.reason = "needs_user"; final.handoff = true; }
  final.spaceId = task && task.spaceId !== undefined ? task.spaceId : null;
  if (page) {
    try {
      const finalUrl = await page.url();
      const finalTitle = await page.title();
      const captured = await page.evaluate(() => {
        const chunks = [];
        const walk = (root) => {
          if (!root) return;
          const el = root.body || root;
          if (el && typeof el.innerText === "string" && el.innerText) chunks.push(el.innerText);
          const nodes = root.querySelectorAll ? root.querySelectorAll("*") : [];
          for (const node of nodes) if (node.shadowRoot) walk(node.shadowRoot);
        };
        walk(document);
        const rows = Array.from(document.querySelectorAll("table tr, [role=row]"))
          .map((r) => (r.innerText || "").trim())
          .filter(Boolean)
          .slice(0, 200);
        return { text: chunks.join("\\n"), rows };
      });
      final.finalPage = {
        url: finalUrl,
        title: finalTitle,
        text: String(captured.text || "").slice(0, 6000),
        rows: Array.isArray(captured.rows) ? captured.rows : [],
      };
    } catch {}
  }
  if (task) {
    if (!final.success || cfg.keepSpace) {
      final.finished = false;
      final.retained = true;
    } else {
      try {
        const tabs = await task.tabs().catch(() => []);
        const keepLabels = cfg.closeOnSuccess ? [] : tabs.map((t) => t.label).filter(Boolean);
        const receipt = await task.finish({ keep: keepLabels });
        final.finished = true;
        final.keptPages = keepLabels;
        final.retained = keepLabels.length > 0;
        final.finishReceipt = receipt;
      } catch (err) {
        final.finished = false;
        final.retained = true;
        final.finishError = String(err?.message || err);
      }
    }
  }
  await writeFile(cfg.resultFile, JSON.stringify(final, null, 2));
}
if (failure) throw new Error(failure);
`;

  const egoArgs = ["nodejs"];
  if (sdkPath) egoArgs.push("--sdk-path", resolve(expandHome(sdkPath)));
  const child = spawn(egoBin, egoArgs, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => { stdout += d; process.stdout.write(d); });
  child.stderr.on("data", (d) => { stderr += d; process.stderr.write(d); });
  child.stdin.end(script);

  const exitCode = await new Promise((resolveExit, reject) => {
    child.on("error", reject);
    child.on("close", (code) => resolveExit(code ?? 1));
  });

  let result = null;
  try { result = JSON.parse(await readFile(resultFile, "utf8")); } catch {}
  await rm(tempDir, { recursive: true, force: true }).catch(() => {});
  const jsonOutPath = args["json-out"] || config.jsonOut
    ? resolve(expandHome(args["json-out"] || config.jsonOut))
    : null;
  if (!result) {
    const failure = classifyRuntimeFailure({ exitCode, stdout, stderr });
    if (stderr.trim()) failure.stderr = stderr.trim().slice(0, 4000);
    console.error("ego-goal: Ego runtime produced no result (exit " + exitCode + ").");
    if (failure.reason === "sandbox_blocked") {
      console.error("ego-goal: sandbox_blocked - the agent sandbox blocked the local ego_cli bootstrap.");
      console.error("ego-goal: rerun this same command with Full Access; do not fall back to computer use or another browser.");
      console.error("ego-goal: if escalation is disabled, ask the user once to enable Full Access or approval mode, then retry.");
    }
    if (stderr.trim()) console.error(stderr.trim());
    if (jsonOutPath) {
      await writeFile(jsonOutPath, JSON.stringify(failure, null, 2));
      console.error("ego-goal: failure written to " + jsonOutPath);
    }
    console.log(JSON.stringify({ exitCode, result: failure }, null, 2));
    return failure.reason === "sandbox_blocked" ? exitCode || 1 : 1;
  }
  result = applyBootstrapClassification(result);
  if (!result.success && result.reason === "sandbox_blocked") {
    console.error("ego-goal: sandbox_blocked - rerun this same command with Full Access; do not fall back to computer use or another browser.");
  }
  if (jsonOutPath) {
    await writeFile(jsonOutPath, JSON.stringify(result, null, 2));
    console.log("ego-goal: result written to " + jsonOutPath);
  }
  console.log(JSON.stringify({ exitCode, result }, null, 2));
  if (result.success) return 0;
  return result.reason === "sandbox_blocked" ? 5 : 1;
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  console.error("ego-goal: " + (error?.message || error));
  process.exitCode = 1;
});
