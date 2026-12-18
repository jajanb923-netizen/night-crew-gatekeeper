import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isSafeSonarRule, sonarFindings, classifyTestRuns, docsDriftFindings } from '../src/scout.js';
import { outdatedFindings, auditFindings } from '../src/deps.js';
import { decideMerge, diffGuard } from '../src/verifier.js';
import { buildBrief } from '../src/dispatcher.js';
import { StateStore } from '../src/state.js';
import { renderMarkdown } from '../src/reporter.js';
import type { Finding } from '../src/types.js';

test('isSafeSonarRule: minor typescript smell safe, major/security not', () => {
  assert.equal(isSafeSonarRule('typescript:S1234', 'MINOR'), true);
  assert.equal(isSafeSonarRule('typescript:S1234', 'MAJOR'), false);
  assert.equal(isSafeSonarRule('typescript:security-hotspot', 'MINOR'), false);
  assert.equal(isSafeSonarRule('java:S1234', 'MINOR'), false);
});

test('sonarFindings keeps rule, severity, file', () => {
  const [f] = sonarFindings({ issues: [{
    rule: 'typescript:S1234', severity: 'MINOR', message: 'Fix this',
    component: 'proj:src/a.ts', line: 7,
  }] });
  assert.equal(f.rule, 'typescript:S1234');
  assert.equal(f.severity, 'MINOR');
  assert.equal(f.file, 'src/a.ts');
  assert.equal(f.safe, true);
});

test('classifyTestRuns', () => {
  assert.equal(classifyTestRuns([true, true]), 'pass');
  assert.equal(classifyTestRuns([false, false]), 'fail');
  assert.equal(classifyTestRuns([true, false]), 'flaky');
  assert.equal(classifyTestRuns([]), 'fail');
});

test('docsDriftFindings reports only missing scripts', () => {
  const drift = docsDriftFindings('run `npm run crew` and `npm run nope`', ['crew', 'test']);
  assert.equal(drift.length, 1);
  assert.match(drift[0].title, /nope/);
});

test('outdatedFindings skips major bumps and current versions', () => {
  const found = outdatedFindings({
    a: { current: '1.2.3', wanted: '1.2.4', latest: '1.2.4' },
    b: { current: '1.0.0', wanted: '1.0.0', latest: '2.0.0' },
    c: { current: '3.0.0', wanted: '3.0.0', latest: '3.0.0' },
  });
  assert.equal(found.length, 1);
  assert.match(found[0].title, /Update a 1\.2\.3 -> 1\.2\.4/);
  assert.equal(found[0].safe, true);
});

test('auditFindings maps severity and stays unsafe', () => {
  const [f] = auditFindings({ vulnerabilities: { x: { severity: 'high', fixAvailable: true } } });
  assert.equal(f.severity, 'MAJOR');
  assert.equal(f.safe, false);
});

test('decideMerge: green tests plus gate, never red tests', () => {
  assert.equal(decideMerge(true, 'OK', 'ERROR').merge, true);
  assert.equal(decideMerge(true, 'NONE', 'OK').gateSource, 'main-fallback');
  assert.equal(decideMerge(true, 'NONE', 'ERROR').merge, false);
  assert.equal(decideMerge(false, 'OK', 'OK').merge, false);
});

test('diffGuard rejects gate config and oversized diffs', () => {
  assert.equal(diffGuard(['sonar-project.properties'], 1).ok, false);
  assert.equal(diffGuard(['src/a.ts'], 10).ok, true);
  assert.equal(diffGuard(Array(9).fill('src/a.ts'), 10).ok, false);
});

test('buildBrief is narrow and forbids weakening tests', () => {
  const f: Finding = {
    key: 'abc', source: 'sonar', title: 'Fix smell', detail: 'typescript:S1 line 2',
    file: 'src/a.ts', rule: 'typescript:S1', severity: 'MINOR', safe: true,
    status: 'queued', attempts: 0, firstSeen: '', lastSeen: '',
  };
  const brief = buildBrief(f);
  assert.match(brief, /Fix smell/);
  assert.match(brief, /never weaken or delete tests/);
});

test('state enqueue is idempotent and finished work never repeats', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'crew-state-'));
  const store = new StateStore(dir);
  await store.load('run-1');
  const raw = {
    source: 'docs-drift' as const, title: 'Missing script', detail: 'd',
    file: 'README.md', rule: 'npm-script', severity: 'MINOR', safe: true,
  };
  assert.equal(store.enqueue(raw), true);
  assert.equal(store.enqueue(raw), false);
  assert.equal(store.pending().length, 1);
  store.transition(store.pending()[0].key, 'merged', 'done');
  await store.save();
  const reloaded = new StateStore(dir);
  await reloaded.load('run-2');
  assert.equal(reloaded.pending().length, 0);
  assert.equal(Object.values(reloaded.state.findings)[0].status, 'merged');
});

test('morning report is honest about failures', () => {
  const md = renderMarkdown({
    version: 1, runId: 'r1', startedAt: '2026-12-18T15:00:00Z', cycle: 3,
    gateBefore: 'NONE', gateAfter: 'ERROR',
    findings: { k: {
      key: 'k', source: 'sonar', title: 'Hard bug', detail: 'd', severity: 'MAJOR',
      safe: false, status: 'needs-human', attempts: 0, firstSeen: '', lastSeen: '',
      note: 'too risky unattended',
    } },
  }, [{ ts: '2026-12-18T16:00:00Z', role: 'scout', event: 'gate', message: 'gate ERROR' }]);
  assert.match(md, /Hard bug/);
  assert.match(md, /too risky unattended/);
  assert.doesNotMatch(md, /gate passed/i);
});
