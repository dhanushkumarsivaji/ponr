import { planAngles, thresholdDeg, thresholdIntervalDeg } from '../../core/physics';
import { num, out, parse } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { width: { type: 'string' }, height: { type: 'string' }, delta: { type: 'string' }, uncertainty: { type: 'string' } });
  const w = num(values['width'], 'width'), h = num(values['height'], 'height'), d = num(values['delta'], 'delta');
  const th = thresholdDeg(w, h);
  out(`EXAMPLE/INPUT BOX ${w} x ${h} cm: theta_c = ${th.toFixed(3)} deg`);
  if (values['uncertainty'] !== undefined) out(`threshold interval: ${thresholdIntervalDeg({ widthCm: w, heightCm: h, dimensionUncertaintyCm: Number(values['uncertainty']) }).map((x) => x.toFixed(3)).join(' .. ')}`);
  planAngles(th, d).forEach((a, i) => out(`A${i + 1} target magnitude: ${a.toFixed(3)} deg (reference ${i < 2 ? 'RECOVER' : 'TOPPLE'} if the measured angle confirms it)`));
  out('These are TARGETS. References come only from measured angles (oracle).');
}
