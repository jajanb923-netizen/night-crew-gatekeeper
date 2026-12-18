import type { RawFinding } from './scout.js';

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | undefined =>
  typeof v === 'object' && v !== null ? (v as Rec) : undefined;
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const parts = (v: string): number[] => v.replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);

export function outdatedFindings(json: unknown): RawFinding[] {
  const data = rec(json);
  if (!data) return [];
  const out: RawFinding[] = [];
  for (const [pkg, raw] of Object.entries(data)) {
    const info = rec(raw);
    const current = str(info?.current);
    const latest = str(info?.latest);
    const wanted = str(info?.wanted) ?? latest;
    if (!current || !latest || current === latest) continue;
    const [cMaj, cMin] = parts(current);
    const [lMaj, lMin] = parts(latest);
    if (lMaj !== cMaj) continue; // major bumps need a human
    out.push({
      source: 'dependency', title: `Update ${pkg} ${current} -> ${latest}`,
      detail: `npm outdated: wanted ${wanted ?? latest}`,
      file: 'package.json', rule: 'npm-outdated',
      severity: lMin > cMin ? 'MAJOR' : 'MINOR', safe: true,
    });
  }
  return out;
}

const AUDIT_SEVERITY: Record<string, string> = {
  critical: 'CRITICAL', high: 'MAJOR', moderate: 'MINOR', low: 'INFO', info: 'INFO',
};

export function auditFindings(json: unknown): RawFinding[] {
  const vulns = rec(rec(json)?.vulnerabilities);
  if (!vulns) return [];
  const out: RawFinding[] = [];
  for (const [pkg, raw] of Object.entries(vulns)) {
    const v = rec(raw);
    const sev = (str(v?.severity) ?? 'info').toLowerCase();
    out.push({
      source: 'dependency', title: `Vulnerable dependency: ${pkg}`,
      detail: `npm audit severity ${sev}, fixAvailable ${JSON.stringify(v?.fixAvailable ?? false)}`,
      file: 'package.json', rule: 'npm-audit',
      severity: AUDIT_SEVERITY[sev] ?? 'INFO', safe: false,
    });
  }
  return out;
}
