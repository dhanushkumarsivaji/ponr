import { approveNewAttempt } from '../../core/attempts';
import { openFromFlags, out, parse, RUN_OPTS, str } from '../util';
// A human approves exactly one new attempt after an attempt ended without a clip. Logged append-only.
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { ...RUN_OPTS, trial: { type: 'string' }, by: { type: 'string' }, reason: { type: 'string' } });
  const a = approveNewAttempt(openFromFlags(values), str(values['trial'], 'trial'), str(values['by'], 'by'), str(values['reason'], 'reason'));
  out(`approved one new attempt after attempt ${a.afterAttempt} (logged). It still counts against the cap. TIMED_OUT jobs may still be running remotely: check first.`);
}
