import { reconcileAttempt } from '../../core/manual';
import { openFromFlags, optStr, out, parse, RUN_OPTS, str, whoami } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { ...RUN_OPTS, attempt: { type: 'string' }, 'job-id': { type: 'string' }, 'not-received': { type: 'boolean' }, leave: { type: 'boolean' }, evidence: { type: 'string' }, by: { type: 'string' } });
  const [trialId, n] = str(values['attempt'], 'attempt').split('/');
  if (!trialId || !n) throw new Error('--attempt <trialId>/<n>');
  const rec = reconcileAttempt(openFromFlags(values), { trialId, attemptNumber: Number(n), by: optStr(values['by']) ?? whoami(), ...(optStr(values['job-id']) ? { jobId: str(values['job-id'], 'job-id') } : {}), notReceived: values['not-received'] === true, leave: values['leave'] === true, evidence: optStr(values['evidence']) ?? '' });
  out(`attempt ${trialId}/${n} is now ${rec.status}`);
}
