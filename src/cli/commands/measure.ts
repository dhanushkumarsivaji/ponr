import { measureCapture, type Role } from '../../core/captureOps';
import { AngleId } from '../../core/schemas/common';
import { measureAttemptFrame } from '../../eval/review';
import { num, openFromFlags, optStr, out, parse, RUN_OPTS, str, whoami } from '../util';
export async function run(args: string[]): Promise<void> {
  const [sub, ...rest] = args;
  if (sub !== 'add') throw new Error('usage: measure add --target capture|attempt ...');
  const { values } = parse(rest, { ...RUN_OPTS, target: { type: 'string' }, angle: { type: 'string' }, role: { type: 'string' }, alias: { type: 'string' }, frame: { type: 'string' }, points: { type: 'string' }, 'direct-deg': { type: 'string' }, direction: { type: 'string' }, unmeasurable: { type: 'string' }, by: { type: 'string' } });
  const r = openFromFlags(values);
  const by = optStr(values['by']) ?? whoami();
  const dir = optStr(values['direction']) as 'left' | 'right' | undefined;
  const common = { ...(optStr(values['points']) ? { points: str(values['points'], 'points') } : {}), ...(values['direct-deg'] !== undefined ? { directDeg: num(values['direct-deg'], 'direct-deg') } : {}), ...(dir ? { direction: dir } : {}), measuredBy: by };
  if (values['target'] === 'capture') {
    const role = str(values['role'], 'role') as Role;
    if (!['start', 'before', 'after'].includes(role)) throw new Error('--role must be start|before|after');
    const rd = measureCapture(r, AngleId.parse(str(values['angle'], 'angle')), role, common);
    out(`recorded ${role}: signed ${rd.signedAngleDeg.toFixed(3)} deg ± ${rd.uncertaintyDeg} (${rd.method})`);
  } else if (values['target'] === 'attempt') {
    const f = num(values['frame'], 'frame');
    if (f !== 0 && f !== 1 && f !== 2) throw new Error('--frame must be 0, 1 or 2');
    const res = measureAttemptFrame(r, { alias: str(values['alias'], 'alias'), frame: f, by, ...common, ...(optStr(values['unmeasurable']) ? { unmeasurable: optStr(values['unmeasurable']) as 'BLUR' } : {}) });
    out(res.recorded); // no reference information is shown here
  } else throw new Error('--target must be capture or attempt');
}
