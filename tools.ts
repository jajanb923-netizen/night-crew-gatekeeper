import { execFile } from 'node:child_process';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { jsonObjectSchema, tool, type JsonObject } from '@future-agi/omega-core';

// Real Omega tools for the Night Crew roles. Paths are confined to the
// workspace; terminal_exec takes an argv array (no shell) so a finding
// title can never inject a command.
const input = jsonObjectSchema({}, {
  additionalProperties: true,
  description: 'Tool input; see each tool description.',
});

function confined(path: string): string {
  const root = resolve(process.cwd());
  const full = resolve(root, path);
  if (full !== root && !full.startsWith(root + sep)) throw new Error(`path escapes workspace: ${path}`);
  return full;
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

type Handler = (input: JsonObject) => Promise<JsonObject>;
function crewTool(name: string, description: string, readOnly: boolean, handler: Handler) {
  return tool({
    name, description, inputSchema: input,
    annotations: {
      title: name, readOnly, destructive: false, idempotent: readOnly, risk: 'low',
      approval: { mode: 'never', reason: 'Workspace-confined Night Crew tool.' },
      evidence: { required: true, kinds: ['argument_keys', 'content_preview'], maxPreviewChars: 1200 },
      provenance: { kind: 'local', source: 'night-crew-gatekeeper' },
    },
    async execute(toolInput, context) {
      const result = await handler(toolInput);
      await context.learn({
        kind: 'tool_success', content: `${name} completed`, confidence: 0.8,
        source: name, tags: ['night-crew', name],
      });
      return { tool: name, ...result };
    },
  });
}

export const scaffoldTools = [
  crewTool('terminal_exec', 'Run one argv command (no shell) in the workspace.', false, async (i) => {
    const argv = Array.isArray(i.argv) ? i.argv.filter((a): a is string => typeof a === 'string') : [];
    if (argv.length === 0) return { code: 1, stderr: 'argv required' };
    return new Promise<JsonObject>((done) => {
      execFile(argv[0], argv.slice(1), { cwd: process.cwd(), timeout: 120_000 }, (err, stdout, stderr) => {
        const code = err && 'code' in err && typeof err.code === 'number' ? err.code : err ? 1 : 0;
        done({ code, stdout: String(stdout).slice(-4000), stderr: String(stderr).slice(-4000) });
      });
    });
  }),
  crewTool('terminal_read', 'Read a UTF-8 file inside the workspace.', true, async (i) => ({
    content: (await readFile(confined(str(i.path)), 'utf8')).slice(0, 20_000),
  })),
  crewTool('terminal_write', 'Write a UTF-8 file inside the workspace.', false, async (i) => {
    await writeFile(confined(str(i.path)), str(i.content), 'utf8');
    return { written: str(i.path) };
  }),
  crewTool('terminal_list', 'List a directory inside the workspace.', true, async (i) => ({
    entries: await readdir(confined(str(i.path) || '.')),
  })),
];
