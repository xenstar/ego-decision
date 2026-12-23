---
name: ego-decision
description: Use ego-decision for Ego Lite browser workflows: turn any browser request into an ego-goal command and run it. Temporarily use only ego-browser for a genuinely unsupported step such as a file upload, then resume ego-goal. Excludes payments, deletions and CAPTCHA/MFA.
---

# ego-decision

For any browser task, create one goal and run it with `ego-goal`. Give Jev the outcome in plain language; Jev chooses and executes every click, scroll, type, and navigation step inside the persistent TaskSpace. Do not ask the user for a click-by-click plan, do not pre-script individual browser steps, and do not fall back to another browser.

Ordinary website behavior - scrolling to below-the-fold controls, search, forms, pagination, tabs, dynamic pages, and reading page content - is handled inside `ego-goal`. Do not hand those steps off.

## Temporary handoff for a genuinely unsupported step

Use the `ego-browser` skill only when a single required step cannot be performed by `ego-goal`'s supported decision operations (for example a local file upload/download, screenshot, or raw network/JS inspection).

1. No permission prompt is needed to switch for that one step. Use only `ego-browser` for the gap; never delegate the remaining workflow or route back into the goal loop during this step.
2. For a planned handoff, end the preceding goal at the prerequisite with `--keep-space`. Record the spaceId, tab label, editor identity, progress and remaining goal. For an unexpected gap inspect the retained state first. Run `ego-browser skill` and use its native guide to attach to the same TaskSpace and tab. Verify the page before acting. Avoid reloads, new tabs and replaying writes.
3. Keep the space open. Immediately return control to `ego-goal --space <spaceId> --tab <label> --goal "<remaining work>"` without a starting URL. Include verified facts and completed actions. Verify the final result and use normal cleanup. If the handoff fails, return the blocker to the goal workflow and continue safe independent steps. Ask only for genuine missing input, permission or human intervention. Never bypass login, CAPTCHA, MFA, payment or deletion restrictions.

## Pre-flight: web research, then Second Judge, then browse

For research, shopping, recommendation, price-comparison, or site-selection tasks, do this before opening the browser:

1. **Search the web first.** Use **Exa search** first; if Exa fails or is unavailable, use **TinyFish** search. Research current product names, Chinese keywords, prices, trusted sellers, reviews, and site rules. Do not start with one direct site search and call the first result good.
2. **Build a short evidence list.** Include candidate names, prices, specs, seller/trust signals, and source links.
3. **Ask Second Judge before acting.** Use the available `secondjudge_*` tools (`secondjudge_decide`, `secondjudge_find`, `secondjudge_rerank`, or `secondjudge_verify`) to choose or rank the candidate and confirm the plan. Record the chosen target and reason.
4. **Then run `ego-goal`.** Open/verify the chosen listings in Ego Lite, keep the tabs open, and verify the final result.

If Second Judge tools are unavailable, say so and proceed with the researched candidate list. Do not skip the web-research step.

## Jev path: ego-goal

Turn the request into one `ego-goal` command and run it. Do not ask the user to write code or provide a click-by-click plan.

```powershell
ego-goal --goal "<goal>" --url "<start-url>" --until "<success-url-substring>" --steps 10
```

`--until` is optional. When omitted, a model-reported `done` is unverified; check `finalPage` before calling the task complete.

## Persistent tab

`ego-goal` uses one TaskSpace named `ego-goal` by default. It reuses that TaskSpace on later calls and keeps it open after success. One request runs all steps in that one tab; it does not open and close a tab per step.

- Continue later: run `ego-goal` again; it reuses `ego-goal`.
- Read a specific existing tab: `--tab p2` (separate runs reset to the active tab, so do not rely on `next_tab` across separate runs).
- Reuse a TaskSpace with `--space <name-or-id>`.
- Start a fresh tab: `--fresh`.
- After success, `ego-goal` finishes the TaskSpace with `keep` pages: the agent animation stops, but the tabs stay open for you.
- Close after success: `--close` only when the user explicitly asks to close the tabs.
- Use `--keep-space` for intermediate handoffs or debugging.
- A failed run retains its TaskSpace for retry and reports `spaceId`.
- If a click opens a new tab (for example a product link), `ego-goal` follows the new tab and continues there automatically. Jev can choose `back` to return to the previous tab/page and open another link in a new tab; product tabs remain open.

Use `finalPage` first. Only use the handoff above for a genuinely unsupported operation.

## Sandbox and Ego bootstrap failures

If `ego-goal` exits 5 or reports `reason: "sandbox_blocked"` with `Failed to connect to ego_cli bootstrap`, the host command sandbox blocked the local Ego Lite bootstrap. The Ego Lite app may be running normally; this is a command-permission boundary, not a browser capability gap and not a provider-network failure.

- Never fall back to computer use, ChatGPT/Codex built-in browser tools, or another browser because of this error. Do not use it as a reason to switch to `ego-browser`; continue with `ego-goal`.
- Rerun the exact same `ego-goal` command with Full Access (outside the agent sandbox). In Codex or ChatGPT desktop, request the command's escalation/full-access option when the session allows approval. Preserve the same goal, URL, `--space`, and `--tab`.
- If the session says approval is `never` or forbids `sandbox_permissions`, do not keep retrying forbidden parameters. Ask the user once to switch that session to Full Access or enable approval mode, then rerun the same command. In Codex, the setting is `approval_policy = "on-request"` in `~/.codex/config.toml`; `never` cannot prompt for escalation, so restart the session after changing it. Do not substitute another browser while waiting.
- The bootstrap failure happens before the decision loop starts or any browser action occurs, so the rerun is safe. If an earlier run already acted in the browser, inspect its `finalPage` and retained `spaceId` first to avoid duplicating writes.
- After the command runs, verify `finalPage` and continue every later browser step through `ego-goal`.

## Provider network failures

`ego-goal` calls the decision-model provider before it acts in the browser. A sandboxed shell can block DNS or egress to `openrouter.ai` or the configured provider. The outer error may only say `fetch failed`; inspect the full error, `cause`, and stderr for the real reason (for example `getaddrinfo ENOTFOUND openrouter.ai`, `EAI_AGAIN`, `ECONNREFUSED`, timeout, or TLS failure).

- Treat this as an execution-environment failure, not a broken browser or a missing capability. Do not switch to `ego-browser`, replace the user's credentials, or report the task as blocked at the first fetch error.
- Rerun the same `ego-goal` goal with network permission: run it outside the sandbox or with the narrowly required network approval, preserving the same goal, URL, `--space`, and `--tab`. One network-enabled rerun is the default.
- Before retrying, check whether the first run changed the page. A failure before the loop starts is safe to rerun; if browser actions already happened, inspect the retained space and continue without duplicating writes.
- If the network-enabled rerun still fails, report the underlying error and the attempted recovery; do not retry in an unbounded loop.

## Returning page content

`ego-goal` returns `finalPage` with `url`, `title`, up to 6000 characters of visible `text`, and `rows` (table rows / `[role=row]`). For large captures, pass `--json-out <path>` and read that file instead of slicing the stdout JSON.

Async tables may render after Jev declares done. Use `--wait-for-selector "table tbody tr"` or `--wait-for-text "<row text>"` with `--wait-timeout-ms 10000` before the final capture. For informational goals such as "open Reddit and give me two interesting posts", read `finalPage.text` and answer from it. Do not stop at "done" without content, and do not switch to native Ego just because the goal is informational.

For a read-only page goal, tell Jev not to click:

```powershell
ego-goal --goal "Open the Reddit homepage and do not click anything; the task is only to read the page" `
  --url "https://www.reddit.com/" `
  --steps 2
```

## Examples

Wikipedia search:

```powershell
ego-goal --goal "Type Jev in the search box and submit" `
  --url "https://en.wikipedia.org/wiki/Main_Page" `
  --text "Jev" `
  --until "/wiki/Jev" `
  --steps 5
```

Reply to an X post when the user authorized the target and text:

```powershell
ego-goal --goal "Click Reply on this post, type the provided comment, and click Post to publish the reply" `
  --url "<post-url>" `
  --text "Nice update!" `
  --steps 6
```

## Supported decision operations

`ego-goal` supports click, hover, type, select, scroll, wait, reload, back, tab switching (next/prev/close), press Enter/Escape, and accept/dismiss dialogs. Use these instead of switching to native Ego. Scrolling adapts to the current viewport height, so controls below the fold stay reachable in short or tall windows. For a genuinely unsupported capability use the temporary handoff above.

## Handoff back to the LLM

If `ego-goal` returns `reason: "needs_user"`, `blocked`, `stuck`, `max_steps_reached`, `no_targets`, or `exception`, read `error` and `finalPage`, then decide the next step as the main LLM.

- `needs_user` (for example a local-network permission prompt): ask the user to handle the browser prompt. After they confirm, rerun `ego-goal`; it reuses the retained space and handles takeover.
- Shell quoting errors such as `'ns' is not recognized` or `'abbucket' is not recognized`: the URL contained `&` and was split by the shell. Wrap the URL in double quotes and rerun; this is not a Jev decision failure.
- For a stale view refresh the observation. For ordinary UI steps (including scrolling or below-the-fold controls) revise the goal and rerun `ego-goal`; use the temporary handoff only for a genuinely unsupported capability.
- `sandbox_blocked`, exit 5, or an error containing `Failed to connect to ego_cli bootstrap`: apply [Sandbox and Ego bootstrap failures](#sandbox-and-ego-bootstrap-failures). Retry the same command with Full Access; do not fall back to computer use or another browser.
- `exception` caused by a provider/DNS/egress failure: apply [Provider network failures](#provider-network-failures). Rerun the same goal with network permission; do not use an `ego-browser` handoff for this.
- Check the result before retrying any uncertain write.

## How to handle a request

1. If the user gives a site but no URL, use the site home page (for example `https://x.com/home`).
2. Pass required typed text with `--text`. If the user lets you choose a short neutral comment, choose one; otherwise use the user's exact text.
3. Use `--until` when there is a clear URL success check. If there is none, omit it and verify with `finalPage`.
4. Run one goal per uninterrupted stage. Do not pre-plan clicks or hand off ordinary scrolling/clicking; let Jev handle the site's UI. Preserve the editor across handoffs.
5. Resume `ego-goal` after every handoff and keep using it on later turns unless the user changes modes.
6. Report the result in plain language: success or failure, steps, final URL, and `spaceId` when retained. Do not dump raw JSON unless asked.

## References

- [Decision layer details](references/decision-layer.md)
- [Install or upgrade Ego Lite](references/install.md)
- [Install Ego Lite on Windows](references/install-windows.md)
- [Install Ego Lite on macOS](references/install-macos.md)
- [Clear cookies, cache, or storage](references/clearing-state.md)
