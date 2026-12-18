# Skill benchmark

Paired end-to-end benchmark: same OpenCode agent and main model, same tasks, two skills.

- **decision:** `ego-decision` skill only (`ego-goal` + Jev 1.16 loop).
- **direct:** `ego-browser` skill only (main agent drives Ego Lite directly).

## Run

```powershell
node bench/run-skills.mjs --runs 1 --out bench/results-skills.json
```

Options:

- `--runs <n>`: runs per task (default 1).
- `--tasks all|id1,id2`: task subset.
- `--arms decision,direct`: choose arms.
- `--model <provider/model>`: OpenCode main model (default `codexplus/group/deepseek`).
- `--timeout-ms <ms>`: per-run timeout (default 240000).
- `--out <path>`: results JSON path.

The fixture server starts automatically on a local port and logs requests; success is checked from the request log plus answer tokens, not from the agent's claim. See [RESULTS.md](RESULTS.md) for the measured run and limitations.
