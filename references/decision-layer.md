# Decision layer details

## Command

`ego-goal` is on PATH after the local install, or run `node bin/ego-goal.mjs` from the repository. It reads the dedicated key from `~/.config/ego-lite-decision/config.json` by default, or from `--config` / `--key-file`.

```powershell
ego-goal --goal "<goal>" --url "<start-url>" --until "<success-url-substring>" --steps 10
```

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
| `--config` | JSON config file |
| `--space` | TaskSpace to reuse or create (default: `ego-goal`) |
| `--tab` | Select a specific tab in the reused TaskSpace (for example `p2`) |
| `--json-out` | Write the full result JSON to a file |
| `--wait-for-text` | Wait for this text before final capture |
| `--wait-for-selector` | Wait for this CSS selector before final capture |
| `--wait-timeout-ms` | Wait timeout (default: 8000) |
| `--fresh` | Create a new unique TaskSpace instead of reusing `ego-goal` |
| `--close` | Close all pages after finishing (default: finish and keep tabs open) |
| `--keep-space` | Debug only: leave the TaskSpace active, which keeps the animation running |
| `--no-cache` | Disable action cache |
| `--batch` / `--no-batch` | Enable or disable batch decisions (default: off) |
| `--visual-fallback` / `--no-visual-fallback` | Enable or disable visual fallback (default: off) |

## TaskSpace lifecycle

Each run uses one persistent TaskSpace and one page; the loop does every step inside that page. The default TaskSpace is named `ego-goal`, is reused on later calls, and on success is finished with its pages kept open. Finishing stops the agent animation while keeping the tabs visible. Do not pass `--keep-space` unless debugging; it leaves the TaskSpace active and the animation running. A failed run retains its TaskSpace for retry and reports `spaceId`.

## Decision operations

The decision loop supports the core Ego interaction actions:

- `click`, `hover`, `type_text`, `type_text_submit`, `select`
- `scroll_down`, `scroll_up`, `wait`, `reload`
- `back`, `close_tab`, `next_tab`, `prev_tab`
- `press_enter`, `press_escape`
- `accept_dialog`, `dismiss_dialog`
- `done`, `blocked`

For a genuinely unsupported operation, follow the temporary handoff in `../SKILL.md`. Use only `ego-browser` for that one step, verify it and immediately resume `ego-goal`. Ordinary website interactions (including scrolling and below-the-fold controls) stay inside `ego-goal`.

## Pre-flight workflow

For research, shopping, or recommendation tasks:

1. Web search first with **Exa**; if Exa fails or is unavailable, fall back to **TinyFish**. Research current names, Chinese keywords, prices, reviews, and site rules.
2. Build a short evidence-backed candidate list with links.
3. Ask Second Judge (`secondjudge_decide` / `secondjudge_find` / `secondjudge_rerank` / `secondjudge_verify`) to choose or rank before browsing.
4. Run `ego-goal` to open/verify the chosen listings; keep the result tabs open.
5. Verify the final result before reporting.

Direct site search without this pre-flight is only appropriate for a simple lookup where the target is already known.

## Multiple tabs

When reading several existing tabs across separate runs, pass `--tab <label>` (for example `--tab p2`). Each new `ego-goal` process starts from the TaskSpace active tab, so `next_tab`/`prev_tab` are for use inside one run; `--tab` is the reliable cross-run selector. For large detail captures, use `--json-out <path>` and read the file instead of truncating stdout JSON.

When a click opens a new tab, `ego-goal` follows it and remembers the previous tab. The `back` operation switches back to the previous tab (or browser history when no tab stack exists). A goal can therefore open several links in new tabs, return to the search page, and leave all product tabs open without switching to native Ego.

## Result

The result includes `success`, `reason`, `steps`, `spaceId`, `retained`, and `finalPage` with `url`, `title`, up to 6000 characters of visible `text` (including open shadow roots), and `rows` from `table tr` / `[role=row]`. For async tables/logs, use `--wait-for-selector` or `--wait-for-text`; otherwise the table may be empty at capture time. A model-reported `jev_done` is unverified unless `--until` passes. If the Ego runtime cannot be reached at all, the CLI emits a structured failure with `reason: "sandbox_blocked"` and a `remediation` when the local bootstrap is blocked by the command sandbox.

## Handoff reasons

- `needs_user`: Ego transferred control to the user, usually for a browser permission prompt. Ask the user to handle it, then rerun; the retained `ego-goal` space is reused and takeover is handled by `ego-goal`.
- For `sandbox_blocked`, exit 5, or `Failed to connect to ego_cli bootstrap`: follow **Sandbox bootstrap blocked** in Troubleshooting. Retry with Full Access; do not switch to computer use, a built-in browser, or `ego-browser`.
- For `exception`, inspect the error and current page before recovery. If the error is `fetch failed` or a DNS/egress failure to the provider (`getaddrinfo ENOTFOUND openrouter.ai`, `EAI_AGAIN`, timeout), follow **Provider fetch failures** in Troubleshooting; this is not a browser capability gap.
- For `blocked`, `stuck`, `no_targets` or `max_steps_reached`, revise the goal and rerun `ego-goal`; use the scoped handoff only for a genuinely unsupported capability. Check prior writes first.
- Shell quoting errors are outside the loop; double-quote URLs containing `&` and rerun.

## Troubleshooting

- If the goal fails with `stuck`, `max_steps_reached`, or `no_targets`, read the result and inspect the retained `spaceId`; do not blindly retry a public write.
- **Sandbox bootstrap blocked:** `Failed to connect to ego_cli bootstrap` (exit 5, or `reason: "sandbox_blocked"`) means the command sandbox blocks the local Ego Lite bootstrap, not that Ego or the browser is broken. In Codex or ChatGPT desktop, rerun the exact same `ego-goal` command with Full Access / escalation when approval is allowed. If the session forbids escalation or sets approval to `never`, ask the user once to switch to Full Access or enable approval mode, then rerun; do not attempt forbidden parameters and do not fall back to computer use or another browser. In Codex, set `approval_policy = "on-request"` in `~/.codex/config.toml` (a `never` policy cannot prompt for escalation) and restart the session. The failure occurs before any browser action, so a straight rerun is safe; if an earlier run already acted, check `finalPage` and `spaceId` first.
- **Provider fetch failures:** `fetch failed` alone is not the diagnosis. Inspect its `cause` and stderr. For sandbox DNS or egress errors to the provider, rerun the same `ego-goal` with network permission (outside the sandbox or with the needed approval), keeping the same goal, `--space`, and `--tab`. Check whether any browser action occurred before retrying; a failure before the loop starts is safe to rerun, while a run that already acted in the browser must resume without duplicating writes. Only if the network-enabled rerun fails, report the underlying error; do not loop.
- Recover missing text with a targeted read; use the scoped handoff only for a genuinely unsupported operation.
- **URLs with `&`:** wrap the URL in double quotes. In cmd/PowerShell, an unquoted or single-quoted URL containing `&` can be split by the shell and produce errors like `'ns' is not recognized` or `'abbucket' is not recognized`. That failure is shell quoting, not Jev.
- **Local-network permission prompt:** Some pages can trigger an Ego Lite permission prompt for local network access. The browser hands control to the user and `ego-goal` may exit with `reason: "exception"` while retaining `spaceId`. Stop, ask the user to allow it, then resume with `takeOverTaskSpace` or rerun `ego-goal`.
- Scrolling uses a step proportional to the current viewport height, so below-the-fold controls stay reachable even in a short window.
- Use native screenshots only within the scoped handoff when necessary.
