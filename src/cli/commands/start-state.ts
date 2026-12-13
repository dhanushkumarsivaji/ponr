import { startStateCommand } from '../../eval/review';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const r = startStateCommand(openFromFlags(values));
  out(`classified ${r.classified}; skipped ${r.skipped} (no early-frame measurements yet)`);
}
