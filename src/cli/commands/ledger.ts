import { writeLedger } from '../../core/ledger';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const { summary } = writeLedger(openFromFlags(values));
  out(`ledger.json and summary.json written. attempts counted ${summary.attempts.counted} of cap ${summary.attempts.authorizedCap}`);
  for (const [k, v] of Object.entries(summary.trialLevel)) out(`  ${k}: ${v}`);
  out(`primary results hash ${summary.hashes.primaryResultsSha256}`);
}
