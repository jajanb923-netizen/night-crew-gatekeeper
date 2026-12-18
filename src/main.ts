import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CrewLog } from './log.js';
import { StateStore } from './state.js';
import { recover, runCycle, type CrewConfig } from './cycle.js';
import { flakyRound } from './scan.js';
import { fetchGate } from './verifier.js';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Gatekeeper Night Crew entrypoint (Omega unattended run).
 * Roles: Scout (scan) -> Dispatcher (Tirion headless) -> Verifier
 * (tests + SonarQube gate, merge or revert) -> Reporter (morning report).
 * State checkpoints after every transition, so killing the process and
 * restarting resumes without redoing finished work (pull-the-plug).
 */
async function main(): Promise<void> {
  const cwd = resolve(arg('--cwd', process.cwd()));
  const once = process.argv.includes('--once');
  const hours = Number(arg('--hours', once ? '0' : '6.5'));
  const intervalMin = Number(arg('--interval-min', '35'));
  const maxCycles = Number(arg('--max-cycles', once ? '1' : '999'));
  const today = new Date().toISOString().slice(0, 10);
  const runDir = resolve(arg('--run-dir', join(cwd, 'runs', today)));
  await mkdir(runDir, { recursive: true });

  const log = new CrewLog(runDir);
  await log.init();
  const store = new StateStore(runDir);
  const runId = `night-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  await store.load(runId);
  const resumed = store.state.runId !== runId;
  if (!resumed) await store.save();

  const cfg: CrewConfig = {
    cwd,
    runDir,
    projectKey: process.env.SONAR_PROJECT_KEY ?? 'jajanb923-netizen_night-crew-gatekeeper',
    tirionCmd: (process.env.TIRION_CMD ?? 'tirion --prompt').split(' ').filter(Boolean),
    fixTimeoutMs: Number(arg('--fix-timeout-min', '15')) * 60_000,
    maxAttempts: 2,
  };

  await log.write('crew', resumed ? 'resume' : 'start',
    `run ${store.state.runId} cycle=${store.state.cycle} hours=${hours} intervalMin=${intervalMin} ` +
    `tirionCmd=${cfg.tirionCmd.join(' ')} project=${cfg.projectKey}`);
  const recovered = await recover(cfg, store, log);

  const deadline = Date.now() + hours * 3_600_000;
  let backoffMin = 0;
  let cyclesThisProcess = 0;
  let pendingRecovered = recovered;
  while (cyclesThisProcess < maxCycles && (once || Date.now() < deadline)) {
    cyclesThisProcess += 1;
    try {
      const outcome = await runCycle(cfg, store, log, pendingRecovered);
      pendingRecovered = [];
      backoffMin = outcome.rateLimited ? Math.min(backoffMin ? backoffMin * 2 : 10, 30) : 0;
      if (outcome.rateLimited) {
        await log.write('crew', 'backoff', `Tirion/Groq rate limited; extra ${backoffMin} min backoff`);
      }
    } catch (err) {
      // A failed cycle must never kill the unattended run.
      await log.write('crew', 'cycle-error', String(err instanceof Error ? err.stack ?? err : err));
      await store.save();
    }
    if (once || cyclesThisProcess >= maxCycles || Date.now() >= deadline) break;

    // Deterministic filler until the next cycle: heartbeat, gate poll,
    // one flaky-test round. No LLM quota spent here.
    const waitMin = intervalMin + backoffMin;
    const waitUntil = Math.min(Date.now() + waitMin * 60_000, deadline);
    await log.write('crew', 'wait', `next cycle in ~${waitMin} min`);
    let flakyDone = false;
    while (Date.now() < waitUntil) {
      await sleep(Math.min(5 * 60_000, Math.max(1_000, waitUntil - Date.now())));
      if (Date.now() >= waitUntil) break;
      const gate = await fetchGate(cfg.projectKey);
      await log.write('crew', 'heartbeat', `alive, main gate=${gate}, cycle=${store.state.cycle}`);
      if (!flakyDone && waitUntil - Date.now() > 3 * 60_000) {
        flakyDone = true;
        for (const f of await flakyRound(cwd, log)) store.enqueue(f);
        await store.save();
      }
    }
  }

  store.state.gateAfter = await fetchGate(cfg.projectKey);
  await store.save();
  await log.write('crew', 'finish',
    `cycles=${store.state.cycle} gateBefore=${store.state.gateBefore ?? '?'} gateAfter=${store.state.gateAfter}`);
  console.log(`Night Crew finished. Report: ${join(runDir, 'morning-report.md')}`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
