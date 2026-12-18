# ego-decision

A standalone Jev decision layer for [Ego Lite](https://github.com/citrolabs/ego-lite). It runs a multi-step browser goal inside one `ego-browser nodejs` process using a decision model, without a main-model turn per browser step.

Derived from [jiangkoumo/ego-decision-layer](https://github.com/jiangkoumo/ego-decision-layer) (MIT, commit `24743cc`). The browser skill references are adapted from the MIT-licensed Ego Lite skill package.

## What it does

1. Takes one goal, starting URL, and optional deterministic success check.
2. Observes the Ego page through a compact DOM element table.
3. Asks the decision model for the next operation and target.
4. Validates the proposal against the current page state.
5. Executes through Ego Lite, follows new tabs automatically, and supports tab back/switch/close.
6. Returns structured evidence, final page text/table rows, and stops on success, blocked, or limit.

The main agent does not participate in every browser step. Second Judge MCP is not used in the browser loop, but the `ego-decision` skill can use it for pre-flight candidate selection and final verification.

## Requirements

- Node.js 22 or newer
- Ego Lite installed (`ego-browser` on PATH)
- An OpenRouter API key (or TypeSafe API key)

The decision layer can use the installed Ego Lite runtime directly, or the forked runtime from `xenstar/ego-lite` via `--sdk-path`.

## Setup

Create a config directory outside the repository:

- Windows: `%USERPROFILE%\.config\ego-lite-decision\`
- macOS/Linux: `~/.config/ego-lite-decision/`

Put two files there:

```text
config.json
openrouter.key
```

`openrouter.key` contains only your dedicated OpenRouter API key. Do not commit it or paste it into chat. Keep it readable only by your user.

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

- `sdkPath`: leave empty to use installed Ego Lite. Set it to the absolute path of `package/ego-browser/dist/out/index.js` in a built `xenstar/ego-lite` checkout to use the fork runtime.
- `provider`: `openrouter` or `typesafe`.
- OpenRouter model: use the exact ID OpenRouter lists (Jev 1.16 is `typesafe/jev-1.16`).
- TypeSafe direct: `baseUrl` `https://api.typesafe.ai/v1`, model `jev-1.16.0`.

## Run

From the repository root:

```powershell
node bin/ego-goal.mjs `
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

## TaskSpace lifecycle

Each run uses one persistent TaskSpace named `ego-goal`, reused on later calls. On success, `ego-goal` finishes the TaskSpace with its pages kept open: the agent animation stops, but the tabs remain visible.

- `--space <name-or-id>`: use another TaskSpace.
- `--tab <label>`: select a specific existing tab (for example `p2`).
- `--fresh`: start a new TaskSpace.
- `--close`: close pages after finishing.
- `--keep-space`: debug only; leaves the TaskSpace active and animation running.
- Failed runs retain the TaskSpace and report `spaceId`.

## Options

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

The key is never printed. It is read by the parent CLI and passed to the Ego runtime through a temporary config file.

## Skill

`SKILL.md` is the `ego-decision` skill. It is an exclusive Jev path for Ego Lite and includes:

- Pre-flight research with Exa, TinyFish fallback, then Second Judge before browsing
- Persistent TaskSpace and kept tabs
- New-tab following and multi-tab back/switch/close
- Final page text, table rows, shadow-root capture, wait controls, `--tab`, and `--json-out`
- Handoff rules for permission prompts and shell quoting

## Verification

```powershell
node --test test\provider.test.mjs
```

## Attribution

See `THIRD-PARTY.md` and `LICENSE`.
