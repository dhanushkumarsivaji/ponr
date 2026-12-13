import { runBatch } from '../../core/runner';
import { BatchId } from '../../core/schemas/common';
import { dryRunProvider, selectProvider } from '../../provider/select';
import { openFromFlags, optStr, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<number> {
  const { values } = parse(args, { ...RUN_OPTS, batch: { type: 'string' }, 'dry-run': { type: 'boolean' }, 'approve-live': { type: 'string' }, 'timeout-sec': { type: 'string' }, 'poll-sec': { type: 'string' } });
  const r = openFromFlags(values);
  const dry = values['dry-run'] === true;
  const provider = dry ? dryRunProvider(r) : selectProvider(r);
  const s = await runBatch(r, {
    batchId: BatchId.parse(str(values['batch'], 'batch')), provider, dryRun: dry, ...(optStr(values['approve-live']) ? { approveLive: str(values['approve-live'], 'approve-live') } : {}),
    ...(values['timeout-sec'] ? { jobTimeoutMs: Number(values['timeout-sec']) * 1000 } : {}), ...(values['poll-sec'] ? { pollIntervalMs: Number(values['poll-sec']) * 1000 } : {}), log: out,
  });
  out(`done: submitted ${s.submitted}, accepted ${s.accepted}, blocked ${s.blocked.length}${s.stoppedBy ? `, stopped by ${s.stoppedBy}` : ''}`);
  return s.blocked.length > 0 || s.stoppedBy ? 3 : 0;
}
