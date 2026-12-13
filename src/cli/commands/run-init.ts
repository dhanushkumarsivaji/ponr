import { initRun, requireMode } from '../../core/runDir';
import { out, optStr, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const r = initRun(requireMode(optStr(values['mode'])), str(values['run'], 'run'));
  out(`created ${r.info.mode} run ${r.info.runId} at ${r.dir}`);
}
