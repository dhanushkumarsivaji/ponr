import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Run } from '../core/runDir';
import { docsDir } from '../core/protocolOps';
import { MockProvider } from './mock';
import { ReactorProvider } from './reactor';
import type { WorldModelProvider } from './types';

export function notesVerified(): boolean {
  const p = resolve(docsDir(), 'PROVIDER_NOTES.md');
  if (!existsSync(p)) return false;
  return /^status:\s*VERIFIED\b/m.test(readFileSync(p, 'utf8'));
}

/** Stand-in for dry runs: has the right source mode and is never called. */
export function dryRunProvider(run: Run): WorldModelProvider {
  const never = (): never => { throw new Error('dry run must not call the provider'); };
  return { name: 'dry-run', model: 'dry-run', sourceMode: run.info.mode === 'live' ? 'live' : 'mock', prepare: never, submit: never, poll: never, download: never, cancel: never } as unknown as WorldModelProvider;
}

/** Mock only for mock runs; live only through the verified adapter. Never falls back. */
export function selectProvider(run: Run): WorldModelProvider {
  if (run.info.mode === 'mock') return new MockProvider('mock');
  if (run.info.mode === 'live') {
    return new ReactorProvider({ apiKey: process.env['REACTOR_API_KEY'], verified: notesVerified() });
  }
  throw new Error('replay runs cannot generate');
}
