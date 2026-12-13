import { freezeBatch } from '../../core/protocolOps';
import { BatchId } from '../../core/schemas/common';
import { names, openFromFlags, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<void> {
  const [sub, ...rest] = args;
  if (sub !== 'freeze') throw new Error('usage: batch freeze --batch <id> --by "A,B" [--exclude "<trialId>:<reason>"]');
  const { values } = parse(rest, { ...RUN_OPTS, batch: { type: 'string' }, by: { type: 'string' }, exclude: { type: 'string', multiple: true } });
  const r = openFromFlags(values);
  const exclude = ((values['exclude'] as string[] | undefined) ?? []).map((s) => { const i = s.indexOf(':'); if (i < 1) throw new Error('--exclude needs "<trialId>:<reason>"'); return { trialId: s.slice(0, i), reason: s.slice(i + 1) }; });
  const f = freezeBatch(r, { batchId: BatchId.parse(str(values['batch'], 'batch')), by: names(values['by'], 'by'), exclude });
  out(`batch ${f.batch.batchId} frozen: ${f.batch.trials.length} trials, ${f.batch.excluded.length} excluded; sha256 ${f.sha256}`);
}
