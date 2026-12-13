import { runMockDemo } from '../../core/demo';
import { artifactsRoot } from '../../core/runDir';
import { out, optStr, parse } from '../util';
export async function run(args: string[]): Promise<number> {
  process.env['PONR_NO_FSYNC'] = '1'; // synthetic data only: skip slow disk flushes
  const { values } = parse(args, { run: { type: 'string' } });
  const d = await runMockDemo(artifactsRoot(), optStr(values['run']) ?? 'mock-demo', out);
  out(`mock demo complete: ${d.run.dir}\nopen ${d.run.path('report.html')} (SYNTHETIC; not FastPAN2 results)`);
  return d.validationFailures.length === 0 && d.checkpointOk ? 0 : 1;
}
