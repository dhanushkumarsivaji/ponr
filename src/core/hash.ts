import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { canonicalJson } from './canonical';

export function sha256String(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}
export function sha256Bytes(b: Uint8Array): string {
  return createHash('sha256').update(b).digest('hex');
}
export function sha256File(path: string): string {
  return sha256Bytes(readFileSync(path));
}
export function sha256Canonical(o: unknown): string {
  return sha256String(canonicalJson(o));
}
