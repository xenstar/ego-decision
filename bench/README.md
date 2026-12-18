# Benchmark

Paired outcome benchmark for `ego-decision`.

## Arms

- **decision:** Jev 1.16 via OpenRouter Decisions (`--provider openrouter`).
- **direct:** a general chat model making the same per-step decisions (`--provider openai-compatible`, default `openai/gpt-4o-mini`).

Both arms use the same loop, page observation, page operations, goals, start URLs, typed text, and objective success checks.

## Run

```powershell
node bench/run.mjs --runs 5 --out bench/results.json
node bench/summarize.mjs
```

Options:

- `--tasks all|id1,id2`: task subset.
- `--runs <n>`: paired runs per task (default 5).
- `--steps <n>`: step cap (default 10).
- `--arms decision,direct`: choose arms.
- `--decision-model <id>`: default `typesafe/jev-1.16`.
- `--direct-model <id>`: default `openai/gpt-4o-mini`.
- `--key-file <path>`: OpenRouter key file.
- `--out <path>`: results JSON path.

The fixture server starts automatically on a local port. See [RESULTS.md](RESULTS.md) for the measured run and its limitations.
