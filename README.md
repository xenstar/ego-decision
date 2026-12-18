<a name="readme-top"></a>

<div align="center">

<h1 align="center">ego-decision</h1>

Give Ego Lite one goal. Jev 1.16 runs every browser step and returns the page.

[Quick start](#-quick-start) · [Usage](#-usage) · [CLI options](#-cli-options) · [Skill](#-skill) · [Report Bug][issues-link] · [Request Feature][issues-link]

[![][github-stars-shield]][github-stars-link]
[![][github-forks-shield]][github-forks-link]
[![][github-issues-shield]][github-issues-link]
[![][github-license-shield]][github-license-link]
[![][node-shield]][node-link]

</div>

<details>
<summary><kbd>Table of contents</kbd></summary>

#### TOC

- [✨ Features](#-features)
- [🧭 How it works](#-how-it-works)
- [🚀 Quick start](#-quick-start)
  - [Requirements](#requirements)
  - [Install](#install)
  - [Configure](#configure)
  - [Run your first goal](#run-your-first-goal)
- [🎯 Usage](#-usage)
  - [Persistent tabs](#persistent-tabs)
  - [Page capture and waits](#page-capture-and-waits)
  - [Pre-flight research](#pre-flight-research)
- [🧩 CLI options](#-cli-options)
- [🧠 Skill](#-skill)
- [🛠️ Local development](#️-local-development)
- [🤝 Contributing](#-contributing)
- [🔗 Links](#-links)
  - [Credits](#credits)
- [📝 License](#-license)

####

</details>

## ✨ Features

- [x] 🧠 **One goal, one loop** - Jev 1.16 picks the next operation and target on every step, so the main model waits for one result instead of steering each click.
- [x] 🪟 **Persistent TaskSpace** - reuses the `ego-goal` space across runs, keeps result tabs open, and stops the agent animation on success.
- [x] 🗂️ **Multi-tab following** - follows links that open new tabs, switches back to the previous tab, and selects an existing tab with `--tab`.
- [x] 📄 **Page evidence** - returns URL, title, visible text, and table rows, with wait controls for async tables.
- [x] 🔐 **Key stays local** - reads your API key from a file outside the repo and passes it to the runtime through a temporary config file.
- [x] 🎛️ **OpenRouter or TypeSafe** - runs on OpenRouter Decisions or TypeSafe direct.
- [x] 🧩 **Validated actions** - checks each proposed operation against the current page targets before Ego executes it.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🧭 How it works

```text
goal + URL + optional --until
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

`ego-goal` takes one goal, a starting URL, and an optional deterministic success check. It observes the Ego page as a compact DOM element table, asks the decision model for the next operation, validates the proposal against the page, and executes it through Ego Lite. The loop stops on success, a blocker, or the step limit.

The main agent does not participate in every browser step. Second Judge MCP is not used inside the browser loop; the `ego-decision` skill can use it for pre-flight candidate selection and final verification.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🚀 Quick start

### Requirements

- Node.js 22 or newer
- [Ego Lite](https://github.com/citrolabs/ego-lite) installed with `ego-browser` on `PATH`
- An OpenRouter API key, or a TypeSafe API key

### Install

```powershell
git clone https://github.com/xenstar/ego-decision.git
cd ego-decision
```

There are no runtime dependencies beyond Node.js and Ego Lite.

### Configure

Create a config directory outside the repository:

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

### Run your first goal

From the repository root:

```powershell
node bin\ego-goal.mjs `
  --goal "Open the More information link" `
  --url "https://example.com" `
  --until "iana.org" `
  --steps 4
```

Or install the launcher and skill on Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\install-routing.ps1
```

That installs `ego-goal.cmd` in `%USERPROFILE%\.local\bin`, the `ego-decision` skill, and the optional `ego-browser` routing overlay. Revert the overlay with `scripts\install-routing.ps1 -Restore`.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🎯 Usage

```powershell
ego-goal --goal "<goal>" --url "<start-url>" --until "<success-url-substring>" --steps 10
```

`--until` is optional. When you omit it, a model-reported `done` is unverified; check `finalPage` before calling the task complete.

### Persistent tabs

Each run uses one persistent TaskSpace named `ego-goal`, reused on later calls. On success, `ego-goal` finishes the TaskSpace with its pages kept open: the agent animation stops, but the tabs stay visible.

- `--space <name-or-id>`: use another TaskSpace.
- `--tab <label>`: select a specific existing tab (for example `p2`).
- `--fresh`: start a new TaskSpace.
- `--close`: close pages after finishing.
- `--keep-space`: debug only; leaves the TaskSpace active and the animation running.
- Failed runs retain the TaskSpace for retry and report `spaceId`.

When a click opens a new tab, `ego-goal` follows it and remembers the previous tab. The `back` operation returns to the previous tab or browser history. That lets one goal open several links in new tabs, return to the search page, and leave all result tabs open.

### Page capture and waits

`ego-goal` returns `finalPage` with `url`, `title`, up to 6000 characters of visible `text` (including open shadow roots), and `rows` from `table tr` / `[role=row]`.

Async tables and logs may render after Jev declares done. Use `--wait-for-selector` or `--wait-for-text` with `--wait-timeout-ms` before the final capture. For large captures, pass `--json-out <path>` and read that file instead of slicing stdout JSON.

### Pre-flight research

For research, shopping, recommendation, price-comparison, or site-selection tasks, the `ego-decision` skill runs this order before browsing:

1. Search the web with Exa first, falling back to TinyFish when Exa fails or is unavailable.
2. Build a short evidence list with candidate names, prices, specs, trust signals, and source links.
3. Ask Second Judge to choose or rank the candidate.
4. Run `ego-goal` on the chosen target and keep the tabs open.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🧩 CLI options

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

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🧠 Skill

`SKILL.md` is the `ego-decision` skill. It is an exclusive Jev path for Ego Lite and covers:

- Pre-flight research with Exa, TinyFish fallback, then Second Judge before browsing
- Persistent TaskSpace and kept tabs
- New-tab following and multi-tab back/switch/close
- Final page text, table rows, shadow-root capture, wait controls, `--tab`, and `--json-out`
- Handoff rules for permission prompts, blockers, and shell quoting

Supported decision operations are click, hover, type, select, scroll, wait, reload, back, tab switching (next/prev/close), press Enter/Escape, and accept/dismiss dialogs. For file upload/download, screenshots, network inspection, or arbitrary page JavaScript, stop and ask the user whether to switch to native Ego.

See [references/decision-layer.md](references/decision-layer.md) for the detailed command and lifecycle notes.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🛠️ Local development

Run the provider tests:

```powershell
node --test test\provider.test.mjs
```

Syntax-check the CLI and loop:

```powershell
node --check bin\ego-goal.mjs
node --check decider-loop.mjs
```

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🤝 Contributing

Issues and pull requests are welcome. Open an issue first for larger changes so the CLI surface and TaskSpace behavior stay predictable. Keep changes generic: no personal paths, no committed keys, and no edits to the official `ego-browser` skill.

[![][pr-welcome-shield]][issues-link]

<div align="right">

[![][back-to-top]](#readme-top)

</div>

## 🔗 Links

### Credits

- **[jiangkoumo/ego-decision-layer](https://github.com/jiangkoumo/ego-decision-layer)** - MIT, commit `24743cc`. The decision engine in `decider-loop.mjs` is adapted from this project.
- **[citrolabs/ego-lite](https://github.com/citrolabs/ego-lite)** - MIT. Browser skill references in `references/` are adapted from the Ego Lite `ego-browser` skill package.
- **[lobehub/lobe-readme-wizard](https://github.com/lobehub/lobe-readme-wizard)** - README layout inspiration.

See [THIRD-PARTY.md](THIRD-PARTY.md) and [AUDIT.md](AUDIT.md) for attribution and the prior-art audit.

<div align="right">

[![][back-to-top]](#readme-top)

</div>

---

#### 📝 License

Copyright © 2026 [xenstar][profile-link]. <br />
This project is [MIT](./LICENSE) licensed.

> _README layout follows [🧙‍♂️ Readme Wizard](https://github.com/lobehub/lobe-readme-wizard 'Generate lobe style product README by MAGIC')_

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
