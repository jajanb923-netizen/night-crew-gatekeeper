import { CrewState, LogEvent } from './types.js';

export function renderMarkdown(state: CrewState, events: LogEvent[]): string {
  const lines: string[] = [];
  lines.push(`# Report`);
  lines.push(`Run ID: ${state.runId}`);
  lines.push(`Started At: ${state.startedAt}`);
  lines.push(`Cycle: ${state.cycle}`);
  if (state.gateBefore) lines.push(`Gate Before: ${state.gateBefore}`);
  if (state.gateAfter) lines.push(`Gate After: ${state.gateAfter}`);

  const statusCounts = Object.values(state.findings).reduce((a, f) => {
    a[f.status] = (a[f.status] || 0) + 1;
    return a;
  }, {} as Record<string, number>);
  lines.push(`\n## Findings Summary`);
  for (const [status, count] of Object.entries(statusCounts)) {
    lines.push(`- ${status}: ${count}`);
  }

  lines.push(`\n## Findings`);
  for (const f of Object.values(state.findings)) {
    const parts = [];
    parts.push(`**${f.status}** ${f.title}`);
    if (f.source) parts.push(`(${f.source})`);
    if (f.attempts) parts.push(`Attempts: ${f.attempts}`);
    if (f.note) parts.push(`Note: ${f.note}`);
    lines.push(`- ${parts.join(' ')}`);
  }

  const notFixed = Object.values(state.findings).filter(f => f.status === 'reverted' || f.status === 'needs-human');
  if (notFixed.length) {
    lines.push(`\n## What we did not fix and why`);
    for (const f of notFixed) {
      lines.push(`- ${f.title}: ${f.status}`);
    }
  }

  lines.push(`\n## Timeline`);
  const recent = events.slice(-50);
  for (const e of recent) {
    lines.push(`${e.ts} ${e.role} ${e.event}: ${e.message}`);
  }

  return lines.join('\n');
}
