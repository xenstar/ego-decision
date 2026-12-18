# Benchmark results

Measured on 2026-12-19 on a Windows machine against a local static fixture site.

## Setup

- **Decision arm:** Jev 1.16 through OpenRouter Decisions (`typesafe/jev-1.16`, server reported `typesafe/jev-1.16-20261216`).
- **Direct arm:** `openai/gpt-4o-mini` through OpenRouter chat completions, using the same loop, the same page observation, and the same page operations.
- **Tasks:** 8 tasks, 5 paired runs each, 40 runs per arm (80 total), step cap 10.
- **Success check:** objective URL and page-content checks. Both arms get the same goal, start URL, typed text, success URL, and content checks.

## Results

| Task | Decision pass | Decision median | Direct pass | Direct median | Speedup |
|---|---|---|---|---|---|
| search | 5/5 | 2649 ms | 5/5 | 3851 ms | 1.45x |
| click-chain | 5/5 | 3428 ms | 5/5 | 5063 ms | 1.48x |
| pagination | 5/5 | 3334 ms | 5/5 | 5169 ms | 1.55x |
| form | 5/5 | 4224 ms | 5/5 | 7052 ms | 1.67x |
| new-tab | 5/5 | 2624 ms | 5/5 | 3384 ms | 1.29x |
| select | 5/5 | 2890 ms | 5/5 | 4853 ms | 1.68x |
| read | 5/5 | 2538 ms | 5/5 | 3429 ms | 1.35x |
| multi-step | 5/5 | 3312 ms | 5/5 | 5384 ms | 1.63x |

| Metric | Decision (Jev 1.16) | Direct (gpt-4o-mini) | Delta |
|---|---|---|---|
| Success | 40/40 (100%) | 40/40 (100%) | same |
| Median wall time (passed) | 3082 ms | 4949 ms | **1.61x faster** |
| Mean wall time (passed) | 3153 ms | 4787 ms | 1.52x faster |
| Avg decision time per run | 759 ms | 2394 ms | 3.15x faster |
| Total tokens (in/out) | 150409 / 23913 | 99447 / 1675 | - |
| Total cost | $0.003159 | $0.010584 | **3.35x cheaper** |
| Cost per task | $0.000079 | $0.000265 | 3.35x cheaper |

## What this shows

On this fixture, Jev 1.16 completed the same tasks with the same 100% success rate, 1.61x faster median wall time, and 3.35x lower cost than a general chat model making each step decision.

The speedup is consistent across all 8 tasks (1.29x to 1.68x). The decision-time gap is larger (3.15x) than the wall-time gap because browser startup, page observation, and action execution are shared overhead in both arms.

## Limitations

- **Local static fixture:** 8 simple tasks on one machine, not live sites with slow networks, popups, CAPTCHAs, or dynamic apps.
- **Direct arm is a controlled proxy:** it uses the same decision loop with a general chat model per step. It is not a hand-written native `ego-browser` script or a full main-agent tool-call loop, which would likely add more overhead, but that was not measured.
- **One model pair:** `typesafe/jev-1.16` versus `openai/gpt-4o-mini`. Other main models may narrow or widen the gap.
- **Small sample:** 5 runs per task (40 per arm). No formal significance test.
- **Pricing snapshot:** costs use OpenRouter pricing at test time and the `cost` returned by the Decisions endpoint for Jev.
- **Task limits:** step cap 10, two-field form instead of a long form, no file upload, no login, no payment.

Raw data: [results.json](results.json).

## Reproduce

```powershell
node bench/run.mjs --runs 5 --out bench/results.json
node bench/summarize.mjs
```

The runner reads the OpenRouter key from `~/.config/ego-lite-decision/openrouter.key` by default, or pass `--key-file <path>`.
