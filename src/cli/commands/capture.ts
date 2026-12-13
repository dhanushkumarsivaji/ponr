import { captureAdd, captureCheck } from '../../core/captureOps';
import { AngleId } from '../../core/schemas/common';
import { num, openFromFlags, optStr, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<void> {
  const [sub, ...rest] = args;
  const { values } = parse(rest, { ...RUN_OPTS, angle: { type: 'string' }, recording: { type: 'string' }, fps: { type: 'string' }, 'start-frame': { type: 'string' }, 'offset-ms': { type: 'string' }, 'synthetic-tilt': { type: 'string' }, tolerance: { type: 'string' } });
  const run0 = openFromFlags(values);
  const angleId = AngleId.parse(str(values['angle'], 'angle'));
  if (sub === 'add') {
    const r = captureAdd(run0, { angleId, ...(optStr(values['recording']) ? { recording: str(values['recording'], 'recording') } : {}), fps: num(values['fps'], 'fps'), startFrame: num(values['start-frame'], 'start-frame'),
      ...(values['offset-ms'] ? { offsetMs: num(values['offset-ms'], 'offset-ms') } : {}), ...(values['synthetic-tilt'] ? { synthetic: { tiltDeg: num(values['synthetic-tilt'], 'synthetic-tilt') } } : {}) });
    out(`registered ${angleId}; start image ${r.startImagePath} sha256 ${r.sha}`);
    out(`next: complete captures/${angleId}/capture.input.json (real outcome, assumptions with evidence notes), then measure add (start, before, after) and capture check`);
  } else if (sub === 'check') {
    const rec = captureCheck(run0, angleId, values['tolerance'] ? num(values['tolerance'], 'tolerance') : undefined);
    out(`stillness ${rec.stillness.result} (delta ${rec.stillness.deltaDeg.toFixed(2)} deg); free-motion ${rec.freeMotion.result} (residual ${rec.freeMotion.residualDeg.toFixed(2)} deg)`);
    out(`angular velocity ${rec.angularVelocityDegPerSec.toFixed(1)} ± ${rec.angularVelocityUncertaintyDegPerSec.toFixed(1)} deg/s (informational)`);
    out(`assumptions: ${rec.assumptions.map((a) => `${a.id}=${a.status}`).join(', ')}`);
    out(rec.captureValid ? 'capture VALID' : `capture INVALID: ${rec.captureInvalidReasons.join(', ')}`);
    return void (rec.captureValid ? undefined : (process.exitCode = 2));
  } else throw new Error('usage: capture add|check ...');
}
