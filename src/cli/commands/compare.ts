import { writeLedger } from '../../core/ledger';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const { rows } = writeLedger(openFromFlags(values));
  for (const r of rows) out(`${r.trialId} ${r.batchId} ${r.validity}/${r.verdict} (${r.verdictReason})`);
}
