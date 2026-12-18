import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { git } from './exec.js';
import type { CrewLog } from './log.js';
import type { StateStore } from './state.js';
import { dispatch } from './dispatcher.js';
import { decideMerge, diffGuard, fetchGate, runChecks } from './verifier.js';
import { renderMarkdown } from './reporter.js';
import { renderHtml } from './report-html.js';
import { scan } from './scan.js';
import type { Finding } from './types.js';

export interface CrewConfig {
  cwd: string;
  runDir: string;
  projectKey: string;
  tirionCmd: string[];
  fixTimeoutMs: number;
  maxAttempts: number;
}

export interface CycleOutcome {
  rateLimited: boolean;
  acted: boolean;
}

async function writeReport(cfg: CrewConfig, store: StateStore, log: CrewLog): Promise<void> {
  const events = await log.readAll();
  const md = renderMarkdown(store.state, events);
  await writeFile(join(cfg.runDir, 'morning-report.md'), md, 'utf8');
  await writeFile(
    join(cfg.runDir, 'morning-report.html'),
    renderHtml(md, 'Gatekeeper Night Crew — morning report'),
    'utf8',
  );
}

/**
 * Pull-the-plug recovery: a finding left in fixing/verifying by a killed
 * process either has a fix commit on its branch (verify it, never redo the
 * fix) or it does not (requeue it). Merged/reverted findings are never
 * touched again.
 */
export async function recover(cfg: CrewConfig, store: StateStore, log: CrewLog): Promise<Finding[]> {
  const toVerify: Finding[] = [];
  for (const f of Object.values(store.state.findings)) {
    if (f.status !== 'fixing' && f.status !== 'verifying') continue;
    const branch = `night/${f.key.slice(0, 8)}`;
    const ahead = await git(['rev-list', '--count', `main..${branch}`], cfg.cwd);
    if (ahead.code === 0 && Number(ahead.stdout.trim()) > 0) {
      store.transition(f.key, 'verifying', 'recovered after restart: fix commit exists, verifying');
      toVerify.push(f);
      await log.write('crew', 'recover', `${f.title}: fix commit on ${branch}, resume at verify`);
    } else {
      store.transition(f.key, 'queued', 'recovered after restart: no fix commit, requeued');
      await log.write('crew', 'recover', `${f.title}: no fix commit, requeued`);
    }
  }
  await store.save();
  return toVerify;
}

async function verifyAndMerge(
  cfg: CrewConfig, store: StateStore, log: CrewLog, f: Finding, branch: string,
): Promise<void> {
  store.transition(f.key, 'verifying');
  await store.save();
  await git(['checkout', branch], cfg.cwd);

  const nameOnly = await git(['diff', '--name-only', `main...${branch}`], cfg.cwd);
  const files = nameOnly.stdout.split('\n').filter(Boolean);
  const stat = await git(['diff', '--shortstat', `main...${branch}`], cfg.cwd);
  const added = Number(stat.stdout.split(' insertion')[0].split(', ').pop() ?? 0) || 0;
  const guard = diffGuard(files.filter((p) => p !== 'package-lock.json'), added);

  const checks = await runChecks(cfg.cwd);
  const branchGate = await fetchGate(cfg.projectKey, branch);
  const mainGate = await fetchGate(cfg.projectKey);
  const decision = guard.ok
    ? decideMerge(checks.ok, branchGate, mainGate)
    : { merge: false, gateSource: 'none', reason: `diff guard: ${guard.reason}` };
  await log.write('verifier', 'decision',
    `${f.title}: tests=${checks.ok ? 'green' : 'red'} branchGate=${branchGate} mainGate=${mainGate} ` +
    `files=${files.length} added=${added} -> ${decision.merge ? 'MERGE' : 'REVERT'} (${decision.reason})`);

  await git(['checkout', 'main'], cfg.cwd);
  if (decision.merge) {
    const merge = await git(
      ['merge', '--no-ff', branch, '-m', `merge(night-crew): ${f.title} [gate:${decision.gateSource}]`],
      cfg.cwd,
    );
    if (merge.code === 0) {
      await git(['branch', '-d', branch], cfg.cwd);
      store.transition(f.key, 'merged', `${decision.reason}; gate source ${decision.gateSource}`);
    } else {
      await git(['merge', '--abort'], cfg.cwd);
      await git(['branch', '-D', branch], cfg.cwd);
      store.transition(f.key, 'reverted', `merge conflict, aborted: ${merge.stderr.slice(-300)}`);
    }
  } else {
    await git(['branch', '-D', branch], cfg.cwd);
    store.transition(f.key, 'reverted',
      `${decision.reason}. checks: ${checks.note.slice(-400)}`);
  }
  store.state.gateAfter = await fetchGate(cfg.projectKey);
  await store.save();
  await log.write('verifier', 'done', `${f.title}: ${store.state.findings[f.key].status}`);
}

/** One full crew cycle: Scout -> Dispatcher (Tirion) -> Verifier -> Reporter. */
export async function runCycle(
  cfg: CrewConfig, store: StateStore, log: CrewLog, recovered: Finding[] = [],
): Promise<CycleOutcome> {
  store.state.cycle += 1;
  const { findings, gate } = await scan(cfg.cwd, cfg.projectKey, log);
  if (!store.state.gateBefore) store.state.gateBefore = gate;
  let added = 0;
  for (const f of findings) if (store.enqueue(f)) added += 1;
  await store.save();
  await log.write('scout', 'enqueue', `${findings.length} findings seen, ${added} new, ` +
    `${store.pending().length} safe queued`);

  // A recovered fix is verified before any new dispatch: finished work first.
  const recoveredFinding = recovered[0];
  if (recoveredFinding) {
    await verifyAndMerge(cfg, store, log, recoveredFinding, `night/${recoveredFinding.key.slice(0, 8)}`);
    await writeReport(cfg, store, log);
    return { rateLimited: false, acted: true };
  }

  const next = store.pending()[0];
  if (!next) {
    await log.write('dispatcher', 'idle', 'no safe queued finding this cycle');
    await writeReport(cfg, store, log);
    return { rateLimited: false, acted: false };
  }

  store.transition(next.key, 'fixing');
  await store.save(); // checkpoint before the long Tirion call (pull-the-plug)
  await log.write('dispatcher', 'dispatch', `${next.title} (attempt ${next.attempts})`);
  const result = await dispatch(next, cfg.cwd, cfg.tirionCmd, cfg.fixTimeoutMs);
  await log.write('dispatcher', 'result',
    `changed=${result.changed} rateLimited=${result.rateLimited} note=${result.note.slice(-300)}`);

  if (!result.changed) {
    await git(['checkout', 'main'], cfg.cwd);
    await git(['branch', '-D', result.branch], cfg.cwd);
    const exhausted = next.attempts >= cfg.maxAttempts;
    store.transition(next.key, exhausted ? 'needs-human' : 'queued',
      `Tirion produced no change${result.rateLimited ? ' (rate limited)' : ''}: ${result.note.slice(-300)}`);
    await store.save();
    await writeReport(cfg, store, log);
    return { rateLimited: result.rateLimited, acted: true };
  }

  await verifyAndMerge(cfg, store, log, next, result.branch);
  await writeReport(cfg, store, log);
  return { rateLimited: result.rateLimited, acted: true };
}
