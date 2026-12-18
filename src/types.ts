export type FindingSource = 'sonar' | 'dependency' | 'flaky-test' | 'docs-drift';

export type FindingStatus =
  | 'queued'
  | 'fixing'
  | 'verifying'
  | 'merged'
  | 'reverted'
  | 'needs-human';

export interface Finding {
  key: string;
  source: FindingSource;
  title: string;
  detail: string;
  file?: string;
  rule?: string;
  severity: string;
  safe: boolean;
  status: FindingStatus;
  attempts: number;
  firstSeen: string;
  lastSeen: string;
  note?: string;
}

export interface CrewState {
  version: 1;
  runId: string;
  startedAt: string;
  cycle: number;
  findings: Record<string, Finding>;
  gateBefore?: string;
  gateAfter?: string;
}

export type RoleName = 'scout' | 'dispatcher' | 'verifier' | 'reporter';

export interface LogEvent {
  ts: string;
  role: RoleName | 'crew';
  event: string;
  message: string;
  data?: Record<string, unknown>;
}
