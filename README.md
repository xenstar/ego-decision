<a name="readme-top"></a>

<div align="center">

<h1 align="center">ego-decision</h1>

<h3 align="center">Type <code>@ego-decision</code>. Say what you want. It does the rest.</h3>

<p>A Jev 1.16 decision layer for <a href="https://github.com/citrolabs/ego-lite">Ego Lite</a>.<br/>One tag, one goal, one persistent tab. No click-by-click plan.</p>

<p><strong>1.91x faster</strong> with half the main-model steps and tool calls of using <code>ego-browser</code> directly in our 8-task OpenCode skill benchmark, with 100% success on both arms.</p>

[Get started](#-get-started) · [Benchmark](#-benchmark) · [How it works](#-how-it-works) · [Report Bug][issues-link] · [Request Feature][issues-link]

[![][github-stars-shield]][github-stars-link]
[![][github-forks-shield]][github-forks-link]
[![][github-issues-shield]][github-issues-link]
[![][github-license-shield]][github-license-link]
[![][node-shield]][node-link]

</div>

## ✨ The whole idea

```text
@ego-decision open the cheapest 1TB SSD on Amazon and keep the top 3 tabs open
```

You tag the skill, describe the goal in plain language, and go do something else. `ego-decision` researches the options, opens Ego Lite, runs every click and page step with Jev 1.16, and hands back the result with the tabs still open.

That is the part we built. Everything below is setup and reference, tucked away so it stays out of your way.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🚀 Get started

### Install with your AI agent

Copy this prompt into your AI agent and send it. The agent handles the download, config, skill install, and test.

```text
Install ego-decision from https://github.com/xenstar/ego-decision for me.

1. Clone the repo into a sensible tools folder and tell me where it is.
2. Check Node.js 22+ and Ego Lite (ego-browser on PATH). If Ego Lite is missing, download and install it from https://github.com/citrolabs/ego-lite and make sure ego-browser is on PATH.
3. Ask me for my OpenRouter or TypeSafe API key. Save it to ~/.config/ego-lite-decision/openrouter.key, readable only by me. Never print it or commit it. Copy config.example.json to ~/.config/ego-lite-decision/config.json and set the provider if I use TypeSafe.
4. Install the ego-decision skill for my agent:
   - Windows: run scripts\install-routing.ps1
   - macOS/Linux: copy SKILL.md and references/ into my agent's skills folder.
5. Run node --test test\provider.test.mjs and confirm it passes.
6. Tell me when I can use @ego-decision with a goal.
```

That is the whole install. When the agent says it is ready, tag `@ego-decision` and describe the goal.

**Codex users:** keep `approval_policy = "on-request"` in `~/.codex/config.toml` (not `never`). Codex runs shell commands in a sandbox that cannot reach the local Ego Lite bootstrap; with `never`, `ego-goal` cannot request escalation and exits with `sandbox_blocked`. The Windows installer links the skill into `~/.codex/skills`.

<details>
<summary><b>⚙️ Manual setup (if you are not using an AI agent)</b></summary>

<br/>

**Requirements**

- Node.js 22 or newer
- Ego Lite installed with `ego-browser` on `PATH`
- An OpenRouter API key, or a TypeSafe API key

**Clone the repo**

```powershell
git clone https://github.com/xenstar/ego-decision.git
cd ego-decision
```

There are no runtime dependencies beyond Node.js and Ego Lite.

**Config files**

Create the config folder outside the repo:

- Windows: `%USERPROFILE%\.config\ego-lite-decision\`
- macOS/Linux: `~/.config/ego-lite-decision/`

Put two files there:

```text
config.json
openrouter.key
```

`openrouter.key` holds only your dedicated OpenRouter API key. Do not commit it or paste it into chat. Keep it readable only by your user.

Copy `config.example.json` to `config.json`:

```json
{
  "provider": "openrouter",
  "model": "typesafe/jev-1.16",
  "baseUrl": "https://openrouter.ai/api/v1",
  "keyFile": "~/.config/ego-lite-decision/openrouter.key",
  "sdkPath": "",
  "steps": 10,
  "batch": false,
  "visualFallback": false
}
```

- `provider`: `openrouter` or `typesafe`.
- `model`: use the exact ID your provider lists. OpenRouter uses `typesafe/jev-1.16`; TypeSafe direct uses `https://api.typesafe.ai/v1` and `jev-1.16.0`.
- `sdkPath`: leave empty to use the installed Ego Lite runtime. To use a built Ego Lite checkout instead, set it to the absolute path of `package/ego-browser/dist/out/index.js`.
- `~/` expands to your home directory on Windows, macOS, and Linux.

**Install the skill**

On Windows, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\install-routing.ps1
```

That installs `ego-goal.cmd` in `%USERPROFILE%\.local\bin` and the `ego-decision` skill, and repairs any legacy overlay copies of the official `ego-browser` skill back into junctions. It never edits the official `ego-browser` skill. Run `scripts\install-routing.ps1 -Restore` to remove the legacy overlay state and restore the official skill paths.

On macOS or Linux, copy `SKILL.md` and `references/` into your agent's skills folder.

</details>

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🎯 What you get

- [x] 🧠 **One tag, one goal** - Jev 1.16 picks the next operation and target on every step. The main model waits for one result.
- [x] ⚡ **Fast, cheap steps** - 1.91x faster than the direct `ego-browser` skill with half the main-model steps in our 8-task benchmark.
- [x] 🪟 **Persistent tabs** - reuses the `ego-goal` space, keeps result tabs open, and stops the agent animation on success.
- [x] 🗂️ **Multi-tab following** - follows links that open new tabs, switches back, and can select an existing tab with `--tab`.
- [x] 🔐 **Key stays local** - reads your API key from a file outside the repo and passes it to the runtime through a temporary config file.
- [x] 🧩 **Validated actions** - checks each proposed operation against the current page before Ego executes it.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 📊 Benchmark

Same OpenCode agent, same main model (`codexplus/group/deepseek`), same 8 local fixture tasks, same objective checks. One arm uses only the `ego-browser` skill; the other uses only `ego-decision`.

| Metric | `ego-decision` | `ego-browser` direct | Delta |
|---|---|---|---|
| Success | 8/8 (100%) | 8/8 (100%) | same |
| Median wall time | 35.9s | 68.6s | **1.91x faster** |
| Median main-model steps | 5 | 10.5 | 2.1x fewer |
| Mean tool calls | 4.9 | 9.5 | 1.95x fewer |
| Output + reasoning tokens | 11,786 | 23,748 | 2.01x fewer |

Pilot sample: 8 tasks, 1 run each per arm. Local static fixture, one main model. See [bench/RESULTS.md](bench/RESULTS.md) for per-task numbers, raw data, and limitations.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🧭 How it works

```text
@ego-decision + goal
        │
        ▼
pre-flight research (Exa, then TinyFish) -> Second Judge picks the target
        │
        ▼
ego-goal -> Ego Lite page -> compact DOM element table
        │
        ▼
Jev 1.16 decision -> validated operation -> Ego Lite
        │
        ▼
structured result + finalPage (url, title, text, rows)
```

For research, shopping, recommendation, price-comparison, or site-selection tasks, the skill searches the web first, builds an evidence list, and asks Second Judge to choose or rank the candidate. Then it runs `ego-goal` on the chosen target and keeps the tabs open.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

<details>
<summary><b>🎯 Run ego-goal from the CLI</b></summary>

<br/>

From the repository root:

```powershell
node bin\ego-goal.mjs `
  --goal "Open the More information link" `
  --url "https://example.com" `
  --until "iana.org" `
  --steps 4
```

With the launcher installed:

```powershell
ego-goal --goal "<goal>" --url "<start-url>" --until "<success-url-substring>" --steps 10
```

`--until` is optional. When you omit it, a model-reported `done` is unverified; check `finalPage` before calling the task complete.

**Persistent tabs**

Each run uses one persistent TaskSpace named `ego-goal`, reused on later calls. On success, `ego-goal` finishes the TaskSpace with its pages kept open: the agent animation stops, but the tabs stay visible.

- `--space <name-or-id>`: use another TaskSpace.
- `--tab <label>`: select a specific existing tab (for example `p2`).
- `--fresh`: start a new TaskSpace.
- `--close`: close pages after finishing.
- `--keep-space`: debug only; leaves the TaskSpace active and the animation running.
- Failed runs retain the TaskSpace for retry and report `spaceId`.

When a click opens a new tab, `ego-goal` follows it and remembers the previous tab. The `back` operation returns to the previous tab or browser history.

**Page capture and waits**

`ego-goal` returns `finalPage` with `url`, `title`, up to 6000 characters of visible `text` (including open shadow roots), and `rows` from `table tr` / `[role=row]`.

Async tables and logs may render after Jev declares done. Use `--wait-for-selector` or `--wait-for-text` with `--wait-timeout-ms` before the final capture. For large captures, pass `--json-out <path>` and read that file instead of slicing stdout JSON.

**Supported decision operations**

Click, hover, type, select, scroll, wait, reload, back, tab switching (next/prev/close), press Enter/Escape, and accept/dismiss dialogs. Scrolling adapts to the current viewport height so below-the-fold controls stay reachable. Ordinary website interactions stay inside `ego-goal`; for a genuinely unsupported operation, follow the temporary handoff in `SKILL.md`, use only `ego-browser` for that one step, verify it and immediately resume `ego-goal`.

</details>

<details>
<summary><b>🧩 CLI options</b></summary>

<br/>

| Option | Meaning |
|---|---|
| `--goal` | Goal for the decision loop (required) |
| `--url` | Starting URL |
| `--until` | Success check: final URL must contain this substring |
| `--text` | Text value for typing (repeatable) |
| `--steps` | Maximum steps |
| `--provider` | `openrouter` or `typesafe` |
| `--model` | Decision model ID |
| `--base-url` | Override API base URL |
| `--key-file` | File containing the API key |
| `--sdk-path` | Absolute path to `dist/out/index.js` |
| `--config` | JSON config file (default: `~/.config/ego-lite-decision/config.json`) |
| `--space` | TaskSpace to reuse or create (default: `ego-goal`) |
| `--tab` | Select a specific tab in the reused TaskSpace |
| `--fresh` | Create a new unique TaskSpace |
| `--close` | Close pages after finishing |
| `--keep-space` | Debug only: keep the TaskSpace active |
| `--json-out` | Write the full result JSON to a file |
| `--wait-for-text` | Wait for text before final capture |
| `--wait-for-selector` | Wait for a CSS selector before final capture |
| `--wait-timeout-ms` | Wait timeout (default: 8000) |
| `--no-cache` | Disable action cache |
| `--batch` / `--no-batch` | Enable or disable batch decisions (default: off) |
| `--visual-fallback` / `--no-visual-fallback` | Enable or disable Canvas/SVG visual fallback (default: off) |

The key is never printed. The parent CLI reads it and passes it to the Ego runtime through a temporary config file.

</details>

<details>
<summary><b>🧠 The ego-decision skill</b></summary>

<br/>

`ego-decision` uses the Jev decision loop and covers the following workflows.

- Pre-flight research with Exa, TinyFish fallback, then Second Judge before browsing
- Persistent TaskSpace and kept tabs
- New-tab following and multi-tab back/switch/close
- Final page text, table rows, shadow-root capture, wait controls, `--tab`, and `--json-out`
- Handoff rules for permission prompts, blockers, shell quoting, and provider network failures (retry the same goal with network permission instead of stopping at `fetch failed`)
- Sandbox/bootstrap recovery: detects `Failed to connect to ego_cli bootstrap` / `sandbox_blocked`, retries the same `ego-goal` command with Full Access when permitted, asks the user once to enable Full Access or approval mode when approval is `never` or escalation is forbidden, and never falls back to computer use or another browser

Any browser task starts by creating one `ego-goal` goal and running it; Jev handles the site's clicks, scrolls, forms and navigation. For a genuinely unsupported operation, follow the temporary handoff in `SKILL.md`. Use only `ego-browser` for that one step, verify it and immediately resume `ego-goal`.

See [references/decision-layer.md](references/decision-layer.md) for the detailed command and lifecycle notes.

</details>

<details>
<summary><b>🛠️ Local development and tests</b></summary>

<br/>

```powershell
node --test test\provider.test.mjs
node --check bin\ego-goal.mjs
node --check decider-loop.mjs
```

</details>

<details>
<summary><b>🔗 Credits and attribution</b></summary>

<br/>

- **[jiangkoumo/ego-decision-layer](https://github.com/jiangkoumo/ego-decision-layer)** - MIT, commit `24743cc`. The decision engine in `decider-loop.mjs` is adapted from this project.
- **[citrolabs/ego-lite](https://github.com/citrolabs/ego-lite)** - MIT. Browser skill references in `references/` are adapted from the Ego Lite `ego-browser` skill package.
- **[lobehub/lobe-readme-wizard](https://github.com/lobehub/lobe-readme-wizard)** - README layout inspiration.

See [THIRD-PARTY.md](THIRD-PARTY.md) and [AUDIT.md](AUDIT.md) for attribution and the prior-art audit.

</details>

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🤝 Contributing

Issues and pull requests are welcome. Open an issue first for larger changes so the CLI surface and TaskSpace behavior stay predictable. Keep changes generic: no personal paths, no committed keys, and no edits to the official `ego-browser` skill.

[![][pr-welcome-shield]][issues-link]

---

#### 📝 License

Copyright © 2026 [xenstar][profile-link]. <br />
This project is [MIT](./LICENSE) licensed.



<!-- LINK GROUP -->

[back-to-top]: https://img.shields.io/badge/-BACK_TO_TOP-black?style=flat-square
[github-forks-link]: https://github.com/xenstar/ego-decision/network/members
[github-forks-shield]: https://img.shields.io/github/forks/xenstar/ego-decision?color=8ae8ff&labelColor=black&style=flat-square
[github-issues-link]: https://github.com/xenstar/ego-decision/issues
[github-issues-shield]: https://img.shields.io/github/issues/xenstar/ego-decision?color=ff80eb&labelColor=black&style=flat-square
[github-license-link]: https://github.com/xenstar/ego-decision/blob/main/LICENSE
[github-license-shield]: https://img.shields.io/github/license/xenstar/ego-decision?color=white&labelColor=black&style=flat-square
[github-stars-link]: https://github.com/xenstar/ego-decision/network/stargazers
[github-stars-shield]: https://img.shields.io/github/stars/xenstar/ego-decision?color=ffcb47&labelColor=black&style=flat-square
[issues-link]: https://github.com/xenstar/ego-decision/issues
[node-link]: https://nodejs.org
[node-shield]: https://img.shields.io/badge/node-%3E%3D22-5FA04E?logo=node.js&labelColor=black&style=flat-square
[pr-welcome-shield]: https://img.shields.io/badge/PR_welcome-%E2%86%92-ffcb47?labelColor=black&style=for-the-badge
[profile-link]: https://github.com/xenstar
