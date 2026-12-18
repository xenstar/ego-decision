# Prior-art audit (2026-12-18)

## Candidates

| Project | Pinned commit / version | License | Provider support | Ego API fit | Reusable |
|---|---|---|---|---|---|
| `jiangkoumo/ego-decision-layer` | `24743cc` / v0.13.0 | MIT | TypeSafe System One + OpenAI-compatible; we added OpenRouter Decisions | Engine takes a Page object; works with Ego 2.3.1 Page APIs. Old bash CLI uses deprecated `taskSpace()`; replaced by `bin/ego-goal.mjs` using `createTaskSpace()` | **Yes — reused `decider-loop.mjs`** |
| `raydocs/egolite-jev` | Not adopted | MIT | TypeSafe first, OpenRouter fallback | Small script using older `taskSpace()` | Reference only |
| `ChenYCL/jev-browser-skill` | Not adopted | Check before reuse | TypeSafe direct, MCP wrapper | Spawns `ego-browser`, older API assumptions | Reference for MCP later |
| `chy4pro/jev-for-chrome` | Not adopted | MIT | TypeSafe/OpenRouter/Cloudflare | Standalone MV3 extension, not Ego | Prompt/action-space reference |

## Decision

Reuse `jiangkoumo/ego-decision-layer`'s engine and adapt it instead of writing a new loop:

- Adapted `decider-loop.mjs` with attribution in `THIRD-PARTY.md`.
- Added an `openrouter-decisions` decider that posts to `/api/v1/decisions`.
- Added `bin/ego-goal.mjs` using `createTaskSpace()` and `--sdk-path`.
- Added persistent TaskSpace, kept pages, new-tab following, multi-tab back/switch/close, final page capture, and wait controls.
