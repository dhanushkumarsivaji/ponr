import { parseArgs } from 'node:util';
import { openRun, requireMode, type Run } from '../core/runDir';
import { redactString } from '../core/redact';

export type OptSpec = Record<string, { type: 'string' | 'boolean'; multiple?: boolean }>;

export function parse(args: string[], options: OptSpec): { values: Record<string, string | boolean | string[] | undefined>; positionals: string[] } {
  const r = parseArgs({ args, options: options as never, allowPositionals: true, strict: true });
  return { values: r.values as Record<string, string | boolean | string[] | undefined>, positionals: r.positionals };
}

export const RUN_OPTS: OptSpec = { mode: { type: 'string' }, run: { type: 'string' } };

export function str(v: unknown, name: string): string {
  if (typeof v !== 'string' || v === '') throw new Error(`--${name} is required`);
  return v;
}
export const optStr = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
export function num(v: unknown, name: string): number {
  const n = Number(str(v, name));
  if (!Number.isFinite(n)) throw new Error(`--${name} must be a finite number`);
  return n;
}
export function names(v: unknown, name: string): string[] {
  return str(v, name).split(',').map((s) => s.trim()).filter(Boolean);
}

export function openFromFlags(v: Record<string, unknown>): Run {
  requireMode(optStr(v['mode']));
  return openRun(optStr(v['mode']), str(v['run'], 'run'));
}

export const whoami = (): string => process.env['USERNAME'] ?? process.env['USER'] ?? 'cli-user';

export function out(line: string): void {
  process.stdout.write(redactString(line) + '\n');
}

export type CommandFn = (args: string[]) => Promise<number | void>;
