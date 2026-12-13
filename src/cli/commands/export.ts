import { exportRun } from '../../core/results';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { ...RUN_OPTS, 'include-raw': { type: 'boolean' } });
  const r = exportRun(openFromFlags(values), { includeRaw: values['include-raw'] === true });
  out(`export verified (${r.files} files) and secret scan clean: ${r.dir}`);
}
