import type { Finding } from './types.js';
import { git, run, tail } from './exec.js';

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export function buildBrief(f: Finding): string {
  const lines = [] as string[];
  if (f.title) lines.push(`title: ${f.title}`);
  if (f.detail) lines.push(`detail: ${f.detail}`);
  if (f.file) lines.push(`file: ${f.file}`);
  if (f.rule) lines.push(`rule: ${f.rule}`);
  if (f.source) lines.push(`source: ${f.source}`);
  lines.push('rules: fix exactly this one finding; smallest change; never edit sonar-project.properties or env files; never weaken or delete tests; dependency updates install the exact newer version named in the title; do not commit.');
  return lines.join('\n');
}

export interface DispatchResult {
  ok: boolean;
  branch: string;
  changed: boolean;
  rateLimited: boolean;
  note: string;
}

export async function dispatch(
  f: Finding,
  cwd: string,
  tirionCmd: string[],
  timeoutMs: number
): Promise<DispatchResult> {
  const branch = `night/${f.key?.slice(0, 8) ?? 'unknown'}`;
  // checkout main then new branch
  let res = await git(['checkout', 'main'], { cwd });
  if (res.code !== 0) {
    return { ok: false, branch, changed: false, rateLimited: false, note: tail(res.stderr, 500) };
  }
  res = await git(['checkout', '-B', branch], { cwd });
  if (res.code !== 0) {
    return { ok: false, branch, changed: false, rateLimited: false, note: tail(res.stderr, 500) };
  }

  const brief = buildBrief(f);
  const cmd = tirionCmd[0];
  const args = [...tirionCmd.slice(1), brief];
  const runRes: RunResult = await run(cmd, args, { cwd, timeoutMs });
  const out = runRes.stdout + runRes.stderr;
  const rateLimited = /429|rate limit/.test(out);

  // check git status, ignore runs/
  const status = await git(['status', '--porcelain'], { cwd });
  const changedFiles = status.stdout.split('\n').filter(l => l && !l.includes('runs/'));
  if (changedFiles.length === 0) {
    return { ok: false, branch, changed: false, rateLimited, note: tail(out, 500) };
  }

  await git(['add', '-A', '--', '.', ':!runs'], { cwd });
  // commit
  const title = f.title ?? 'fix';
  await git(['commit', '-m', `fix(night-crew): ${title}`], { cwd });

  return { ok: true, branch, changed: true, rateLimited, note: tail(out, 500) };
}

