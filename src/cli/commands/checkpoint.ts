import { recordCheckpoint, verifyCheckpoint } from '../../core/results';
import { openFromFlags, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<number> {
  const [sub, ...rest] = args;
  const { values } = parse(rest, { ...RUN_OPTS, label: { type: 'string' } });
  const r = openFromFlags(values);
  if (sub === 'record') { const c = recordCheckpoint(r, str(values['label'], 'label')); out(`recorded ${c.label}: primary ${c.primaryResultsSha256}`); return 0; }
  if (sub === 'verify') { const v = verifyCheckpoint(r, str(values['label'], 'label')); out(v.ok ? 'checkpoint verified: results hashes unchanged' : `checkpoint FAILED: ${v.problems.join('; ')}`); return v.ok ? 0 : 1; }
  throw new Error('usage: checkpoint record|verify --label <l>');
}
