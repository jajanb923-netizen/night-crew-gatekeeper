# Report
Run ID: night-2026-12-18T04-55-19-020Z
Started At: 2026-12-18T04:55:19.020Z
Cycle: 4
Gate Before: OK
Gate After: OK

## Findings Summary
- needs-human: 1
- merged: 2

## Findings
- **needs-human** Update @future-agi/omega-core 1.0.1 -> 1.5.0 (dependency) Attempts: 2 Note: Tirion produced no change (rate limited):  Limit 200000, Used 199248, Requested 6072. Please try again in 38m18.24s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing (type=tokens, code=rate_limit_exceeded)
  next: wait 38m 19s, then retry it in the session with `tirion --resume sess_ff3f0162e4184766`

- **merged** Update @future-agi/omega-memory 1.0.1 -> 1.5.0 (dependency) Attempts: 1 Note: Branch gate not computed and main gate passed before merge; gate source main-fallback
- **merged** Update @future-agi/omega-sdk 1.0.1 -> 1.5.0 (dependency) Attempts: 1 Note: Branch gate not computed and main gate passed before merge; gate source main-fallback

## What we did not fix and why
- Update @future-agi/omega-core 1.0.1 -> 1.5.0: needs-human

## Timeline
2026-12-18T04:55:24.749Z scout enqueue: 3 findings seen, 3 new, 3 safe queued
2026-12-18T04:55:24.751Z dispatcher dispatch: Update @future-agi/omega-core 1.0.1 -> 1.5.0 (attempt 1)
2026-12-18T04:55:33.646Z dispatcher result: changed=false rateLimited=true note=200000, Used 196752, Requested 6087. Please try again in 20m26.447999999s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing (type=tokens, code=rate_limit_exceeded)
  next: wait 20m 27s, then retry it in the session with `tirion --resume sess_554484f84e76a565`

2026-12-18T04:55:33.786Z crew backoff: Tirion/Groq rate limited; extra 10 min backoff
2026-12-18T04:55:33.786Z crew wait: next cycle in ~22 min
2026-12-18T05:00:34.924Z crew heartbeat: alive, main gate=OK, cycle=1
2026-12-18T05:00:36.446Z scout flaky-round: test rounds true,true -> pass
2026-12-18T05:05:37.681Z crew heartbeat: alive, main gate=OK, cycle=1
2026-12-18T05:10:38.956Z crew heartbeat: alive, main gate=OK, cycle=1
2026-12-18T05:15:40.117Z crew heartbeat: alive, main gate=OK, cycle=1
2026-12-18T05:17:34.787Z scout gate: SonarQube main gate: OK
2026-12-18T05:17:35.774Z scout sonar-issues: 0 open SonarQube issues
2026-12-18T05:17:38.702Z scout npm-outdated: 3 safe dependency updates
2026-12-18T05:17:39.973Z scout npm-audit: 0 vulnerable dependencies (needs human)
2026-12-18T05:17:39.974Z scout docs-drift: 0 documented scripts missing
2026-12-18T05:17:39.982Z scout enqueue: 3 findings seen, 0 new, 3 safe queued
2026-12-18T05:17:39.983Z dispatcher dispatch: Update @future-agi/omega-core 1.0.1 -> 1.5.0 (attempt 2)
2026-12-18T05:17:50.816Z dispatcher result: changed=false rateLimited=true note= Limit 200000, Used 199248, Requested 6072. Please try again in 38m18.24s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing (type=tokens, code=rate_limit_exceeded)
  next: wait 38m 19s, then retry it in the session with `tirion --resume sess_ff3f0162e4184766`

2026-12-18T05:17:50.985Z crew backoff: Tirion/Groq rate limited; extra 20 min backoff
2026-12-18T05:17:50.985Z crew wait: next cycle in ~32 min
2026-12-18T05:22:52.635Z crew heartbeat: alive, main gate=OK, cycle=2
2026-12-18T05:22:54.820Z scout flaky-round: test rounds true,true -> pass
2026-12-18T05:27:56.377Z crew heartbeat: alive, main gate=OK, cycle=2
2026-12-18T05:35:16.885Z crew resume: run night-2026-12-18T04-55-19-020Z cycle=2 hours=0.6 intervalMin=10 tirionCmd=/home/hatch/workspace/wemakedevs-night-shift/run-tirion-crew-qwen.sh project=jajanb923-netizen_night-crew-gatekeeper
2026-12-18T05:35:18.758Z scout gate: SonarQube main gate: OK
2026-12-18T05:35:19.956Z scout sonar-issues: 0 open SonarQube issues
2026-12-18T05:35:23.169Z scout npm-outdated: 3 safe dependency updates
2026-12-18T05:35:24.787Z scout npm-audit: 0 vulnerable dependencies (needs human)
2026-12-18T05:35:24.788Z scout docs-drift: 0 documented scripts missing
2026-12-18T05:35:24.801Z scout enqueue: 3 findings seen, 0 new, 2 safe queued
2026-12-18T05:35:24.802Z dispatcher dispatch: Update @future-agi/omega-memory 1.0.1 -> 1.5.0 (attempt 1)
2026-12-18T05:37:12.197Z dispatcher result: changed=true rateLimited=true note=: Limit 7000, Used 6548, Requested 6144. Please try again in 48.788571428s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.c…
tirion: completed in 1m 37s, 2 tool calls, qwen/qwen3.8-27b, 18,049 input and 315 output tokens, $0.02, session sess_f7980d38e3fe640a
 npm install code=0
2026-12-18T05:37:23.279Z verifier decision: Update @future-agi/omega-memory 1.0.1 -> 1.5.0: tests=green branchGate=UNKNOWN mainGate=OK files=2 added=15 -> MERGE (Branch gate not computed and main gate passed before merge)
2026-12-18T05:37:24.438Z verifier done: Update @future-agi/omega-memory 1.0.1 -> 1.5.0: merged
2026-12-18T05:37:24.447Z crew backoff: Tirion/Groq rate limited; extra 10 min backoff
2026-12-18T05:37:24.447Z crew wait: next cycle in ~20 min
2026-12-18T05:42:25.823Z crew heartbeat: alive, main gate=OK, cycle=3
2026-12-18T05:42:27.309Z scout flaky-round: test rounds true,true -> pass
2026-12-18T05:47:28.881Z crew heartbeat: alive, main gate=OK, cycle=3
2026-12-18T05:52:30.051Z crew heartbeat: alive, main gate=OK, cycle=3
2026-12-18T05:57:25.753Z scout gate: SonarQube main gate: OK
2026-12-18T05:57:26.916Z scout sonar-issues: 0 open SonarQube issues
2026-12-18T05:57:29.860Z scout npm-outdated: 2 safe dependency updates
2026-12-18T05:57:31.364Z scout npm-audit: 0 vulnerable dependencies (needs human)
2026-12-18T05:57:31.379Z scout docs-drift: 0 documented scripts missing
2026-12-18T05:57:31.381Z scout enqueue: 2 findings seen, 0 new, 1 safe queued
2026-12-18T05:57:31.388Z dispatcher dispatch: Update @future-agi/omega-sdk 1.0.1 -> 1.5.0 (attempt 1)
2026-12-18T06:00:27.385Z dispatcher result: changed=true rateLimited=true note=: Limit 7000, Used 6559, Requested 6280. Please try again in 50.048571428s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.c…
tirion: completed in 2m 33s, 3 tool calls, qwen/qwen3.8-27b, 24,357 input and 567 output tokens, $0.02, session sess_e8679150b860cea5
 npm install code=0
2026-12-18T06:00:38.612Z verifier decision: Update @future-agi/omega-sdk 1.0.1 -> 1.5.0: tests=green branchGate=UNKNOWN mainGate=OK files=2 added=35 -> MERGE (Branch gate not computed and main gate passed before merge)
2026-12-18T06:00:39.980Z verifier done: Update @future-agi/omega-sdk 1.0.1 -> 1.5.0: merged