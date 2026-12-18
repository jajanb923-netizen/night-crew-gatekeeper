import type { Finding } from './types.js';

export type RawFinding = Omit<Finding, 'key' | 'status' | 'attempts' | 'firstSeen' | 'lastSeen'>;

const DANGER = ['security', 'crypt', 'password', 'sql', 'xss', 'auth'];

export function isSafeSonarRule(rule: string, severity: string): boolean {
  if (severity !== 'MINOR' && severity !== 'INFO') return false;
  if (!rule.startsWith('typescript:') && !rule.startsWith('javascript:')) return false;
  const lower = rule.toLowerCase();
  return !DANGER.some((w) => lower.includes(w));
}

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | undefined =>
  typeof v === 'object' && v !== null ? (v as Rec) : undefined;
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

export function sonarFindings(json: unknown): RawFinding[] {
  const issues = rec(json)?.issues;
  if (!Array.isArray(issues)) return [];
  const out: RawFinding[] = [];
  for (const raw of issues) {
    const i = rec(raw);
    if (!i) continue;
    const rule = str(i.rule) ?? '';
    const severity = str(i.severity) ?? 'INFO';
    const message = str(i.message) ?? 'SonarQube issue';
    const component = str(i.component) ?? '';
    const file = component.includes(':') ? component.slice(component.indexOf(':') + 1) : component;
    out.push({
      source: 'sonar', title: message, detail: `${rule} line ${String(i.line ?? '?')}`,
      file, rule, severity, safe: isSafeSonarRule(rule, severity),
    });
  }
  return out;
}

export function classifyTestRuns(runs: boolean[]): 'pass' | 'fail' | 'flaky' {
  if (runs.length === 0) return 'fail';
  if (runs.every(Boolean)) return 'pass';
  return runs.some(Boolean) ? 'flaky' : 'fail';
}

export function docsDriftFindings(readme: string, scripts: string[]): RawFinding[] {
  const names = new Set<string>();
  for (const m of readme.matchAll(/npm run ([A-Za-z0-9:_-]+)/g)) names.add(m[1]);
  return [...names].filter((n) => !scripts.includes(n)).map((n) => ({
    source: 'docs-drift' as const, title: `README documents missing script: ${n}`,
    detail: 'Documented in README but absent from package.json scripts',
    file: 'README.md', rule: 'npm-script', severity: 'MINOR', safe: true,
  }));
}
