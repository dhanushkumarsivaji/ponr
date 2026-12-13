import { computeOracle } from '../../core/captureOps';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<number> {
  const { values } = parse(args, RUN_OPTS);
  const { entries, warnings } = computeOracle(openFromFlags(values));
  for (const e of entries) out(`${e.angleId}: ${e.angleSource ? 'synthetic controlled' : 'measured'} ${e.signedMeasuredAngleDeg.toFixed(2)} deg (interval ${e.angleIntervalDeg.map((x) => x.toFixed(2)).join('..')}) -> ${e.reference} [${e.referenceReason}] push ${e.flipPushDegPerSec.toFixed(1)} deg/s (informational)`);
  for (const w of warnings) out(`WARNING ${w}`);
  return warnings.length > 0 ? 2 : 0;
}
