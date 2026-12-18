# Skill benchmark results

Measured on 2026-12-19 on a Windows machine against a local static fixture site.

## What is compared

The same OpenCode agent with the same configured main model (`codexplus/group/deepseek`) runs the same 8 tasks twice:

- **Decision arm:** uses only the `ego-decision` skill (tag-style goal, `ego-goal` runs the Jev 1.16 loop).
- **Direct arm:** uses only the official `ego-browser` skill (main agent drives Ego Lite directly, step by step).

Both arms use the same Ego Lite browser, same goals, same start URLs, same typed text, and objective success checks based on the fixture server's request log plus answer tokens where relevant. Every run is a fresh OpenCode session.

## Sample

- 8 tasks, 1 run per task per arm (8 paired runs per arm, 16 total). This is a pilot sample; repeat with `--runs 5` for a larger set.
- Model: `codexplus/group/deepseek`.
- Cost is not reported by this provider (reported cost is 0).

## Per-task results

| Task | Decision wall | Decision steps/tools | Direct wall | Direct steps/tools | Both pass |
|---|---|---|---|---|---|
| search | 19.5s | 3 / 2 | 52.1s | 6 / 5 | yes |
| click-chain | 58.4s | 7 / 6 | 67.0s | 11 / 10 | yes |
| pagination | 35.1s | 5 / 4 | 86.1s | 15 / 14 | yes |
| form | 84.6s | 10 / 9 | 85.1s | 10 / 9 | yes |
| new-tab | 42.6s | 7 / 6 | 58.0s | 10 / 9 | yes |
| select | 31.0s | 5 / 4 | 55.2s | 10 / 9 | yes |
| read | 36.7s | 5 / 4 | 81.3s | 11 / 10 | yes |
| multi-step | 34.0s | 5 / 4 | 70.2s | 11 / 10 | yes |

## Overall

| Metric | Decision (`ego-decision`) | Direct (`ego-browser`) | Delta |
|---|---|---|---|
| Success | 8/8 (100%) | 8/8 (100%) | same |
| Median wall time | 35.9s | 68.6s | **1.91x faster** |
| Mean wall time | 42.7s | 69.4s | 1.62x faster |
| Median main-model steps | 5 | 10.5 | 2.1x fewer |
| Mean tool calls | 4.9 | 9.5 | 1.95x fewer |
| Output + reasoning tokens | 11,786 | 23,748 | 2.01x fewer |
| Cache-read tokens | 2,450,510 | 4,275,584 | 1.74x fewer |

## Interpretation

In this pilot, the decision skill matched the direct skill's 100% success rate while finishing in about half the wall time and using about half the main-model steps, tool calls, and output/reasoning tokens. The direct skill needed the main agent to drive Ego Lite step by step; the decision skill handed the loop to `ego-goal`.

## Limitations

- **Small sample:** 1 run per task (8 paired runs per arm). Task order alternates by run, but variance is not averaged out.
- **Single main model:** `codexplus/group/deepseek` only. Different main models may change the gap.
- **Local static fixture:** 8 simple tasks on one machine, not live sites with slow networks, popups, CAPTCHAs, or dynamic apps.
- **Global instructions apply to both arms:** both arms also run the same global verification step (Second Judge) before answering.
- **Cost not measured:** this provider reports cost 0. Token counts and steps are the usage signal here.
- **OpenCode overhead included:** skill loading and session startup are part of wall time for both arms.
- **Task limits:** step cap 10 in the skill flow, two-field form, no login, no payment, no file upload.

Raw data: [results-skills.json](results-skills.json).

## Reproduce

```powershell
node bench/run-skills.mjs --runs 1 --out bench/results-skills.json
```

Requires `opencode` on PATH with the configured model, both skills installed, and Ego Lite installed.
