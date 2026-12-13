import { cpSync, readdirSync, rmSync } from 'node:fs';
import { listAllAttempts, saveAttempt } from '../../core/attempts';
import { writeJsonAtomic } from '../../core/fsio';
import { artifactsRoot, initRun, openRun } from '../../core/runDir';
import { out, parse, RUN_OPTS, str } from '../util';

// replay create --mode live --run <id> --new-id <id2>: read-only offline copy; every attempt is relabelled "replay".
export async function run(args: string[]): Promise<void> {
  const [sub, ...rest] = args;
  if (sub !== 'create') throw new Error('usage: replay create --mode live --run <id> --new-id <id2>');
  const { values } = parse(rest, { ...RUN_OPTS, 'new-id': { type: 'string' } });
  const src = openRun(str(values['mode'], 'mode'), str(values['run'], 'run'));
  if (src.info.mode !== 'live') throw new Error('only live runs can be replayed');
  const dst = initRun('replay', str(values['new-id'], 'new-id'), artifactsRoot(), { originalRunId: src.info.runId });
  for (const e of readdirSync(src.dir).filter((n) => n !== 'run.json' && n !== 'export' && n !== 'review-queue')) cpSync(src.path(e), dst.path(e), { recursive: true });
  for (const a of listAllAttempts(dst)) saveAttempt(dst, { ...a, sourceMode: 'replay' });
  rmSync(dst.path('ledger.json'), { force: true });
  writeJsonAtomic(dst.path('REPLAY.json'), { originalRunId: src.info.runId, note: 'read-only offline copy; not a new result' });
  out(`replay run ${dst.info.runId} created from ${src.info.runId}. Run compare/report on it to view offline.`);
}
