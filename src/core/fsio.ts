import { appendFileSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import type { ZodType } from 'zod';

/** Join path parts under root; throws if the result escapes root. */
export function safeJoin(root: string, ...parts: string[]): string {
  const base = resolve(root);
  const target = resolve(base, ...parts);
  const rel = relative(base, target);
  if (rel === '' ) return target;
  if (rel.startsWith('..') || isAbsolute(rel) || rel.split(sep).includes('..')) {
    throw new Error(`path escapes root: ${parts.join('/')}`);
  }
  return target;
}

/** fsync is on by default. Tests and the mock demo may set PONR_NO_FSYNC=1 to avoid slow disk flushes. */
const durable = (): boolean => process.env['PONR_NO_FSYNC'] !== '1';

export function ensureDir(p: string): void {
  mkdirSync(p, { recursive: true });
}

/** Atomic write: temp file in same directory, fsync, rename. */
export function writeFileAtomic(path: string, data: string | Uint8Array): void {
  ensureDir(dirname(path));
  const tmp = `${path}.tmp-${process.pid}-${Date.now()}`;
  const fd = openSync(tmp, 'w');
  try {
    if (typeof data === 'string') writeSync(fd, data);
    else writeSync(fd, data);
    if (durable()) fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, path);
}

export function writeJsonAtomic(path: string, value: unknown): void {
  writeFileAtomic(path, JSON.stringify(value, null, 2) + '\n');
}

/** Append one JSON line and flush to disk before returning. */
export function appendJsonl(path: string, value: unknown): void {
  ensureDir(dirname(path));
  const fd = openSync(path, 'a');
  try {
    writeSync(fd, JSON.stringify(value) + '\n');
    if (durable()) fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function readJson<T>(path: string, schema?: ZodType<T>): T {
  const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return schema ? schema.parse(raw) : (raw as T);
}

export function readJsonl<T>(path: string, schema?: ZodType<T>): T[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => {
      const raw: unknown = JSON.parse(l);
      return schema ? schema.parse(raw) : (raw as T);
    });
}

export function exists(p: string): boolean {
  return existsSync(p);
}

export { appendFileSync };
