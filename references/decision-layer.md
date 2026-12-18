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

Advanced capabilities such as file upload/download, screenshots, network inspection, and arbitrary page JavaScript/CDP are not decision operations. If a task needs one of those while `ego-decision` is active, tell the user and ask whether to switch to native Ego; do not silently fall back.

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

The result includes `success`, `reason`, `steps`, `spaceId`, `retained`, and `finalPage` with `url`, `title`, up to 6000 characters of visible `text` (including open shadow roots), and `rows` from `table tr` / `[role=row]`. For async tables/logs, use `--wait-for-selector` or `--wait-for-text`; otherwise the table may be empty at capture time. A model-reported `jev_done` is unverified unless `--until` passes.

## Handoff reasons

- `needs_user`: Ego transferred control to the user, usually for a browser permission prompt. Ask the user to handle it, then rerun; the retained `ego-goal` space is reused and takeover is handled by `ego-goal`.
- `exception` with `finalPage`: the loop stopped on an unexpected error; the LLM decides whether to rerun `ego-goal` or hand off to the user. Do not switch to native Ego.
- `blocked` / `stuck` / `no_targets` / `max_steps_reached`: the LLM can revise the goal and rerun `ego-goal`, or ask the user; do not switch to native Ego and do not blindly repeat public writes.
- Shell quoting errors are outside the loop; double-quote URLs containing `&` and rerun.

## Troubleshooting

- If the goal fails with `stuck`, `max_steps_reached`, or `no_targets`, read the result and inspect the retained `spaceId`; do not blindly retry a public write.
- If a transient fetch error occurs, the provider retries once. If it still fails, report the error and do not loop.
- If content is missing from `finalPage.text`, rerun `ego-goal` with a read-only goal or report the limitation; do not switch to native `ego-browser` while `ego-decision` is active.
- **URLs with `&`:** wrap the URL in double quotes. In cmd/PowerShell, an unquoted or single-quoted URL containing `&` can be split by the shell and produce errors like `'ns' is not recognized` or `'abbucket' is not recognized`. That failure is shell quoting, not Jev.
- **Local-network permission prompt:** Taobao/Tmall and similar pages can trigger an Ego Lite permission prompt for local network access. The browser hands control to the user and `ego-goal` may exit with `reason: "exception"` while retaining `spaceId`. Stop, ask the user to allow it, then resume with `takeOverTaskSpace` or rerun `ego-goal`.
- **Screenshots:** `ego-goal` uses the DOM element table, not screenshots. While `ego-decision` is active, do not use screenshots or coordinate clicks as a fallback; revise the goal and rerun `ego-goal` or hand off to the user.
