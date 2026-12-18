import type { LogEvent, RoleName } from './types.js';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export class CrewLog {
  private readonly dir: string;
  readonly file: string;

  constructor(dir: string) {
    this.dir = dir;
    this.file = join(dir, 'log.jsonl');
  }

  async init(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
  }

  async write(
    role: RoleName | 'crew',
    event: string,
    message: string,
    data?: Record<string, unknown>,
  ): Promise<LogEvent> {
    const entry: LogEvent = {
      ts: new Date().toISOString(),
      role,
      event,
      message,
      ...(data !== undefined ? { data } : {}),
    };
    await appendFile(this.file, JSON.stringify(entry) + '\n', 'utf8');
    return entry;
  }

  async readAll(): Promise<LogEvent[]> {
    let raw: string;
    try {
      raw = await readFile(this.file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw err;
    }
    return raw
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as LogEvent);
  }
}
