import { run, tail } from './exec.js';

export interface MergeDecision {
  merge: boolean;
  gateSource: string;
  reason: string;
}

export async function fetchGate(projectKey: string, branch?: string): Promise<string> {
  const url = new URL('https://sonarcloud.io/api/qualitygates/project_status');
  url.searchParams.append('projectKey', projectKey);
  if (branch) url.searchParams.append('branch', branch);
  try {
    const response = await run('curl', ['-s', url.toString()], { timeoutMs: 15000 });
    const data = JSON.parse(response.stdout);
    return data.projectStatus?.status ?? 'UNKNOWN';
  } catch {
    return 'UNKNOWN';
  }
}

export function decideMerge(testOk: boolean, branchGate: string, mainGate: string): MergeDecision {
  const NONE = 'NONE';
  const UNKNOWN = 'UNKNOWN';
  const OK = 'OK';
  if (!testOk) {
    return { merge: false, gateSource: 'none', reason: 'Tests failed' };
  }
  if (branchGate === OK) {
    return { merge: true, gateSource: 'branch', reason: 'Branch gate OK' };
  }
  if ((branchGate === NONE || branchGate === UNKNOWN) && mainGate === OK) {
    return { merge: true, gateSource: 'main-fallback', reason: 'Branch gate not computed and main gate passed before merge' };
  }
  return { merge: false, gateSource: 'none', reason: `Branch gate ${branchGate}, main gate ${mainGate}` };
}

export function diffGuard(files: string[], addedLines: number): { ok: boolean; reason: string } {
  const forbidden = files.some(f => f.includes('sonar-project.properties') || f.includes('.env') || f.includes('.github'));
  if (forbidden) return { ok: false, reason: 'Forbidden file modified' };
  if (files.length > 8) return { ok: false, reason: 'Too many files changed' };
  if (addedLines > 600) return { ok: false, reason: 'Too many added lines' };
  return { ok: true, reason: 'Changes acceptable' };
}

export async function runChecks(cwd: string): Promise<{ ok: boolean; note: string }> {
  const { stdout: typeOut, stderr: typeErr, code: typeCode } = await run('npm', ['run', 'typecheck'], { cwd, timeoutMs: 300000 });
  const { stdout: testOut, stderr: testErr, code: testCode } = await run('npm', ['test'], { cwd, timeoutMs: 300000 });
  const ok = typeCode === 0 && testCode === 0;
  const combined = typeOut + typeErr + '\n' + testOut + testErr;
  const note = combined.slice(-800);
  return { ok, note };
}

