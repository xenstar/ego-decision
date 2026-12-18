---
name: ego-decision
description: Exclusive Jev 1.16 decision path for Ego Lite. Use when the user tags @ego-decision or asks for browser work in Ego Lite: every browser step runs through ego-goal in one persistent TaskSpace, including search, click chains, pagination, navigation, forms, comments/posts when authorized, and reading page content. Do not fall back to native ego-browser scripts, screenshots, coordinate clicks, or browse mode unless the user explicitly switches. Not for payments, deletions, CAPTCHA/MFA.
---

# ego-decision

This skill is the **exclusive Jev path**. Once it is active in a conversation, every browser action goes through `ego-goal`. Do not switch to native `ego-browser` scripts, screenshots, coordinate clicks, or browse mode unless the user explicitly says to switch to native Ego or tags `@ego-browser`.

The official `ego-browser` skill stays untouched. While `ego-decision` is active, do not follow its native script path.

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
- Use a different tab: `--space <name-or-id>`.
- Start a fresh tab: `--fresh`.
- After success, `ego-goal` finishes the TaskSpace with `keep` pages: the agent animation stops, but the tabs stay open for you.
- Close after success: `--close` only when the user explicitly asks to close the tabs.
- Do not use `--keep-space`; it leaves the TaskSpace active and the animation running (debug only).
- A failed run retains its TaskSpace for retry and reports `spaceId`.
- If a click opens a new tab (for example a product link), `ego-goal` follows the new tab and continues there automatically. Jev can choose `back` to return to the previous tab/page and open another link in a new tab; product tabs remain open.

Do not run separate native Ego inspection commands or create/close extra tabs. Use the result's `finalPage` content instead.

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

`ego-goal` supports click, hover, type, select, scroll, wait, reload, back, tab switching (next/prev/close), press Enter/Escape, and accept/dismiss dialogs. Use these instead of switching to native Ego. For advanced capabilities outside this set (file upload/download, screenshots, network inspection, arbitrary page JavaScript), stop and ask the user whether to switch to native Ego.

## Handoff back to the LLM

If `ego-goal` returns `reason: "needs_user"`, `blocked`, `stuck`, `max_steps_reached`, `no_targets`, or `exception`, read `error` and `finalPage`, then decide the next step as the main LLM. Stay on the Jev path.

- `needs_user` (for example a local-network permission prompt): ask the user to handle the browser prompt. After they confirm, rerun `ego-goal`; it reuses the retained space and handles takeover.
- Shell quoting errors such as `'ns' is not recognized` or `'abbucket' is not recognized`: the URL contained `&` and was split by the shell. Wrap the URL in double quotes and rerun; this is not a Jev decision failure.
- `blocked`, `stuck`, or `no_targets`: revise the goal and rerun `ego-goal`, or report the blocker to the user. Do not switch to native Ego, screenshots, or coordinate clicks.
- Never use screenshots or coordinate clicks while this skill is active.

## How to handle a request

1. If the user gives a site but no URL, use the site home page (for example `https://x.com/home`).
2. Pass required typed text with `--text`. If the user lets you choose a short neutral comment, choose one; otherwise use the user's exact text.
3. Use `--until` when there is a clear URL success check. If there is none, omit it and verify with `finalPage`.
4. Run the command once. One goal uses one persistent TaskSpace and one page; the loop handles every step inside it.
5. Once `ego-decision` is active, all later browser work in that conversation also uses `ego-goal`, even if the user does not tag it again. Do not fall back to native Ego unless the user explicitly switches.
6. Report the result in plain language: success or failure, steps, final URL, and `spaceId` when retained. Do not dump raw JSON unless asked.

## References

- [Decision layer details](references/decision-layer.md)
- [Install or upgrade Ego Lite](references/install.md)
- [Install Ego Lite on Windows](references/install-windows.md)
- [Install Ego Lite on macOS](references/install-macos.md)
- [Clear cookies, cache, or storage](references/clearing-state.md)
