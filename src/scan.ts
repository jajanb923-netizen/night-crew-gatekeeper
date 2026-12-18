import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { run } from './exec.js';
import type { CrewLog } from './log.js';
import { classifyTestRuns, docsDriftFindings, sonarFindings, type RawFinding } from './scout.js';
import { auditFindings, outdatedFindings } from './deps.js';
import { fetchGate } from './verifier.js';

export interface ScanResult {
  findings: RawFinding[];
  gate: string;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Scout role: deterministic scans only, no LLM. Every source may fail soft. */
export async function scan(cwd: string, projectKey: string, log: CrewLog): Promise<ScanResult> {
  const findings: RawFinding[] = [];
  const gate = await fetchGate(projectKey);
  await log.write('scout', 'gate', `SonarQube main gate: ${gate}`);

  try {
    const url = new URL('https://sonarcloud.io/api/issues/search');
    url.searchParams.set('componentKeys', projectKey);
    url.searchParams.set('resolved', 'false');
    url.searchParams.set('ps', '100');
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (res.ok) {
      const found = sonarFindings(await res.json());
      findings.push(...found);
      await log.write('scout', 'sonar-issues', `${found.length} open SonarQube issues`);
    } else {
      await log.write('scout', 'sonar-issues', `SonarQube issues API HTTP ${res.status}`);
    }
  } catch (err) {
    await log.write('scout', 'sonar-issues', `SonarQube issues fetch failed: ${String(err)}`);
  }

  const outdated = await run('npm', ['outdated', '--json'], { cwd, timeoutMs: 120_000 });
  const outdatedFound = outdatedFindings(parseJson(outdated.stdout));
  findings.push(...outdatedFound);
  await log.write('scout', 'npm-outdated', `${outdatedFound.length} safe dependency updates`);

  const audit = await run('npm', ['audit', '--json'], { cwd, timeoutMs: 120_000 });
  const auditFound = auditFindings(parseJson(audit.stdout));
  findings.push(...auditFound);
  await log.write('scout', 'npm-audit', `${auditFound.length} vulnerable dependencies (needs human)`);

  try {
    const readme = await readFile(join(cwd, 'README.md'), 'utf8');
    const pkg = parseJson(await readFile(join(cwd, 'package.json'), 'utf8')) as
      | { scripts?: Record<string, string> }
      | undefined;
    const drift = docsDriftFindings(readme, Object.keys(pkg?.scripts ?? {}));
    findings.push(...drift);
    await log.write('scout', 'docs-drift', `${drift.length} documented scripts missing`);
  } catch (err) {
    await log.write('scout', 'docs-drift', `docs drift check failed: ${String(err)}`);
  }

  return { findings, gate };
}

/** Deterministic filler work between cycles: repeated test rounds hunt flakes. */
export async function flakyRound(cwd: string, log: CrewLog, rounds = 2): Promise<RawFinding[]> {
  const results: boolean[] = [];
  for (let i = 0; i < rounds; i += 1) {
    const res = await run('npm', ['test'], { cwd, timeoutMs: 300_000 });
    results.push(res.code === 0);
  }
  const verdict = classifyTestRuns(results);
  await log.write('scout', 'flaky-round', `test rounds ${results.join(',')} -> ${verdict}`);
  if (verdict === 'pass') return [];
  return [{
    source: 'flaky-test',
    title: verdict === 'flaky' ? 'Flaky test suite detected' : 'Test suite failing on main',
    detail: `npm test rounds: ${results.map((r) => (r ? 'pass' : 'fail')).join(', ')}`,
    file: 'test', rule: 'flaky-round', severity: 'MAJOR', safe: false,
  }];
}
