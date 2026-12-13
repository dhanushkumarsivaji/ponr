import { scanDirForSecrets } from '../../core/scan';
import { out } from '../util';
export async function run(args: string[]): Promise<number> {
  if (args.length !== 1) throw new Error('usage: scan-secrets <dir>');
  const hits = scanDirForSecrets(args[0]!);
  for (const h of hits) out(`HIT ${h.name} ${h.file} ${h.sample}`);
  out(hits.length === 0 ? 'scan clean' : `${hits.length} secret-like hit(s)`);
  return hits.length === 0 ? 0 : 1;
}
