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
  lines.push('rules: use ONLY the shell tool, never apply_patch or file tools; fix exactly this one finding; smallest change; never edit sonar-project.properties or env files; never weaken or delete tests; dependency updates: edit package.json to the exact newer version named in the title and nothing else; do not run npm install (sandbox has no network, the crew installs after you); do not commit.');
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

  // Tirion's sandbox has no network: it edits package.json, the crew
  // materialises the dependency change (lockfile + node_modules) here.
  let installNote = '';
  if (f.source === 'dependency') {
    const install = await run('npm', ['install', '--ignore-scripts'], { cwd, timeoutMs: 300_000 });
    installNote = ` npm install code=${install.code}`;
    if (install.code !== 0) installNote += ` ${tail(install.stderr, 300)}`;
  }
  await git(['add', '-A', '--', '.', ':!runs'], { cwd });
  // commit
  const title = f.title ?? 'fix';
  await git(['commit', '-m', `fix(night-crew): ${title}`], { cwd });

  return { ok: true, branch, changed: true, rateLimited, note: tail(out, 500) + installNote };
}

