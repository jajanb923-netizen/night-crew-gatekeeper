# Gatekeeper Night Crew

An unattended overnight crew that keeps its own repository green. Built for
the WeMakeDevs Night Shift hackathon with **Tirion** (coding agent),
**Omega** (agent runtime/spec), and **SonarQube Cloud** (quality gate).

Every cycle, four roles hand off explicitly:

| Role | Job |
|---|---|
| **Scout** | Reads SonarQube Cloud issues + quality gate, `npm outdated`, `npm audit`, README/docs drift, and repeated test rounds for flakes. Deterministic, no LLM. |
| **Dispatcher** | Picks the next safe finding, creates branch `night/<key>`, and hands exactly that one finding to **Tirion headless** (`tirion --prompt`) with a narrow brief. |
| **Verifier** | Runs typecheck + tests and reads the SonarQube quality gate. Merges to `main` only when tests are green and the gate passes; otherwise the branch is reverted and the reason recorded. |
| **Reporter** | Writes the morning report (Markdown + HTML): what merged, what failed and why, what needs a human, gate before/after, full timeline. |

Safety rules the crew cannot break: no merge on red tests, no merge when the
gate fails, diff size/file limits, `sonar-project.properties` and env files
are untouchable, major dependency bumps and vulnerabilities go to the
needs-human list instead of being auto-fixed.

Crash safety (pull-the-plug): state checkpoints to disk after every
transition with an idempotency key per finding. Kill the process mid-fix,
restart it, and it resumes — a fix commit already on its branch goes
straight to verification, finished findings are never redone.

## Run

```bash
npm install
npm test
npm run typecheck
npm run crew:once   # one full cycle
npm run crew        # unattended loop (default ~6.5 hours, 35 min cycles)
```

Configuration via environment (see `.env.example`): `SONAR_PROJECT_KEY`,
`TIRION_CMD` (default `tirion --prompt`; the brief is appended as the last
argument), `GROQ_API_KEY` for Tirion/Omega model access. Useful flags:
`--hours`, `--interval-min`, `--max-cycles`, `--run-dir`, `--fix-timeout-min`.

Each run writes `runs/<date>/log.jsonl` (timestamped), `state.json`
(checkpoint), and `morning-report.md` / `morning-report.html`.

## Honest limitations

- SonarQube Cloud automatic analysis computes the gate for `main` (and pull
  requests), not for local `night/*` branches. When the branch gate is not
  computed, the Verifier requires the current `main` gate to be passing
  before merging and records `gate source: main-fallback` in the log and
  report — it never claims a branch gate passed when it did not run. The
  merged result is then re-analysed on `main` after push.
- Model quota is finite: on a 429 the crew backs off exponentially and
  keeps doing deterministic work (scans, test rounds, gate polling) instead
  of dying.

## License

MIT
