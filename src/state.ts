import type { CrewState, Finding, FindingStatus } from './types.js';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export function findingKey(source: string, rule: string, file: string, title: string): string {
  return createHash('sha256').update([source, rule, file, title].join('\u0000')).digest('hex').slice(0, 16);
}

const SEVERITY_ORDER: Record<string, number> = {
  BLOCKER: 0,
  CRITICAL: 1,
  MAJOR: 2,
  MINOR: 3,
  INFO: 4,
};

export class StateStore {
  file: string;
  state: CrewState;

  constructor(dir: string) {
    this.file = join(dir, 'state.json');
    this.state = { version: 1, runId: '', startedAt: new Date().toISOString(), cycle: 0, findings: {} };
  }

  async load(runId: string): Promise<CrewState> {
    try {
      const raw = await readFile(this.file, 'utf8');
      const parsed = JSON.parse(raw) as CrewState;
      if (parsed && parsed.version === 1) {
        this.state = parsed;
        return this.state;
      }
    } catch {
      // fall through to fresh state
    }
    this.state = { version: 1, runId, startedAt: new Date().toISOString(), cycle: 0, findings: {} };
    return this.state;
  }

  async save(): Promise<void> {
    await mkdir(join(this.file, '..'), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    await rename(tmp, this.file);
  }

  enqueue(f: Omit<Finding, 'key' | 'status' | 'attempts' | 'firstSeen' | 'lastSeen'>): boolean {
    const key = findingKey(f.source, f.rule ?? '', f.file ?? '', f.title);
    const now = new Date().toISOString();
    const existing = this.state.findings[key];
    if (existing) {
      existing.lastSeen = now;
      existing.title = f.title;
      if (f.detail !== undefined) existing.detail = f.detail;
      return false;
    }
    this.state.findings[key] = { ...f, key, status: 'queued', attempts: 0, firstSeen: now, lastSeen: now };
    return true;
  }

  transition(key: string, status: FindingStatus, note?: string): void {
    const finding = this.state.findings[key];
    if (!finding) return;
    finding.status = status;
    if (status === 'fixing') finding.attempts += 1;
    if (note !== undefined) finding.note = note;
  }

  pending(): Finding[] {
    return Object.values(this.state.findings)
      .filter((f) => f.status === 'queued' && f.safe)
      .sort((a, b) => {
        const sa = SEVERITY_ORDER[a.severity] ?? 99;
        const sb = SEVERITY_ORDER[b.severity] ?? 99;
        if (sa !== sb) return sa - sb;
        return a.firstSeen.localeCompare(b.firstSeen);
      });
  }
}
