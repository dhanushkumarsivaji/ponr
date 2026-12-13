import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { findSecrets } from './redact';

const TEXT_EXT = /\.(json|jsonl|md|txt|html|csv|ts|tsx|js|sha256|env|example)$/i;

export interface ScanHit { file: string; name: string; sample: string }

export function scanDirForSecrets(dir: string): ScanHit[] {
  const hits: ScanHit[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d)) {
      if (e === 'node_modules') continue;
      // Never open real secret files: the scanner checks what we produce, it does not read the user's secrets.
      if (e === '.env' || (e.startsWith('.env.') && e !== '.env.example')) continue;
      const p = join(d, e);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (TEXT_EXT.test(e) && st.size < 20 * 1024 * 1024) {
        for (const f of findSecrets(readFileSync(p, 'utf8'))) hits.push({ file: p, name: f.name, sample: f.sample });
      }
    }
  };
  walk(dir);
  return hits;
}
