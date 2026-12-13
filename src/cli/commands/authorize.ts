import { appendAuthorization } from '../../core/authorize';
import { BatchId } from '../../core/schemas/common';
import { names, num, openFromFlags, optStr, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { ...RUN_OPTS, 'add-batch': { type: 'string' }, 'trial-cap': { type: 'string' }, 'attempt-cap': { type: 'string' }, by: { type: 'string' }, note: { type: 'string' }, confirm: { type: 'string' }, kind: { type: 'string' } });
  const r = openFromFlags(values);
  const kind = optStr(values['kind']) === 'PILOT' ? 'PILOT' : 'EXPERIMENTAL';
  const a = appendAuthorization(r, { kind, addBatches: optStr(values['add-batch']) ? str(values['add-batch'], 'add-batch').split(',').map((x) => BatchId.parse(x.trim())) : [], trialCap: num(values['trial-cap'], 'trial-cap'), attemptCap: num(values['attempt-cap'], 'attempt-cap'), by: names(values['by'], 'by'), note: str(values['note'], 'note'), confirm: str(values['confirm'], 'confirm') });
  out(`authorization appended: ${a.authId} (trial cap ${a.cumulativeTrialCap}, attempt cap ${a.cumulativeAttemptCap})`);
}
