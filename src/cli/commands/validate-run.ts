import { validateRun } from '../../core/results';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<number> {
  const { values } = parse(args, RUN_OPTS);
  const f = validateRun(openFromFlags(values));
  f.forEach((x) => out(`FAIL ${x.trialId}: ${x.reason}`));
  out(f.length === 0 ? 'validate-run: PASS' : `validate-run: ${f.length} failure(s)`);
  return f.length === 0 ? 0 : 1;
}
