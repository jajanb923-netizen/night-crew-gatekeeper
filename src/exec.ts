export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export async function run(
  cmd: string,
  args: readonly string[] = [],
  opts: {
    cwd?: string;
    timeoutMs?: number;
    env?: NodeJS.ProcessEnv;
    maxBuffer?: number;
  } = {}
): Promise<RunResult> {
  const { cwd, timeoutMs, env, maxBuffer = 8 * 1024 * 1024 } = opts;
  const { execFile } = await import('node:child_process');
  return new Promise<RunResult>((resolve) => {
    execFile(
      cmd,
      args,
      { cwd, env, timeout: timeoutMs, maxBuffer },
      (error, stdout, stderr) => {
        const raw = error && 'code' in error ? (error as { code?: unknown }).code : 0;
        resolve({ code: typeof raw === 'number' ? raw : error ? 1 : 0, stdout: stdout?.toString() ?? '', stderr: stderr?.toString() ?? '' });
      }
    );
  });
}

export async function git(args: readonly string[], cwd: string | { cwd: string } = process.cwd()): Promise<RunResult> {
  return run('git', args, { cwd: typeof cwd === 'string' ? cwd : cwd.cwd });
}

export function tail(s: string, n: number = 2000): string {
  if (s.length <= n) return s;
  return s.slice(-n);
}
