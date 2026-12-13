import { latestExperimental, readAuths } from '../../core/authorize';
import { countedAttempts, listAllAttempts, listAttempts, trialBlockReason } from '../../core/attempts';
import { loadFrozenProtocol } from '../../core/layout';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
// Prints trial ids only: no condition, angle, reference or caption.
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const r = openFromFlags(values);
  const p = loadFrozenProtocol(r);
  const all = listAllAttempts(r);
  const cap = latestExperimental(readAuths(r))?.cumulativeAttemptCap ?? 0;
  out(`run ${r.info.runId} (${r.info.mode}); counted attempts ${countedAttempts(all)} of cap ${cap}`);
  for (const s of p.slots) { const a = listAttempts(r, s.trialId); out(`${s.trialId} ${s.batchId}: ${a.length === 0 ? 'unattempted' : a.map((x) => `#${x.attemptNumber}=${x.status}`).join(' ')}${trialBlockReason(a, r) ? ` [blocked: ${trialBlockReason(a, r)}]` : ''}`); }
  const amb = all.filter((a) => a.status === 'SUBMIT_AMBIGUOUS');
  if (amb.length) out(`UNRESOLVED AMBIGUOUS: ${amb.map((a) => `${a.trialId}/${a.attemptNumber}`).join(', ')}`);
}
