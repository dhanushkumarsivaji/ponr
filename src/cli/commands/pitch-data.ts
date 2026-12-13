import { pitchData } from '../../core/results';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const d = pitchData(openFromFlags(values));
  out(`pitch data written (live: docs/pitch/pitch-data.json; mock/replay: inside the run directory). ${String(d['note'])}`);
}
