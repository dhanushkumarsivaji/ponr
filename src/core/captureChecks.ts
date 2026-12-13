// Pure capture checks (spec 4.3). Magnitudes in degrees.
import { expectedFreeMotionDeg } from './physics';

export function stillnessCheck(beforeAbsDeg: number, startAbsDeg: number, uncertaintyDeg: number): { deltaDeg: number; result: 'PASS' | 'FAIL' } {
  const deltaDeg = Math.abs(beforeAbsDeg - startAbsDeg);
  return { deltaDeg, result: deltaDeg <= 2 * uncertaintyDeg ? 'PASS' : 'FAIL' };
}

export interface FreeMotionInput {
  box: { widthCm: number; heightCm: number };
  thresholdDeg: number;
  startAbsDeg: number;
  afterAbsDeg: number;
  dtSec: number;
  toleranceDeg: number;
  combinedUncertaintyDeg: number;
}

/** Expected motion is away from the threshold: magnitude grows above it, shrinks below it. */
export function freeMotionCheck(i: FreeMotionInput): { expectedChangeDeg: number; residualDeg: number; result: 'PASS' | 'FAIL' | 'UNCERTAIN' } {
  const d0 = Math.abs(i.startAbsDeg - i.thresholdDeg);
  const mag = expectedFreeMotionDeg(i.box, d0, i.dtSec);
  const dir = i.startAbsDeg >= i.thresholdDeg ? 1 : -1;
  const expectedChangeDeg = dir * mag;
  const residualDeg = Math.abs(i.afterAbsDeg - (i.startAbsDeg + expectedChangeDeg));
  let result: 'PASS' | 'FAIL' | 'UNCERTAIN';
  if (residualDeg <= i.toleranceDeg) result = 'PASS';
  else if (residualDeg > i.toleranceDeg + i.combinedUncertaintyDeg) result = 'FAIL';
  else result = 'UNCERTAIN';
  return { expectedChangeDeg, residualDeg, result };
}

/** Informational angular velocity estimate with its uncertainty sqrt(2)*u/dt. */
export function angularVelocityEstimate(startSignedDeg: number, afterSignedDeg: number, dtSec: number, uncertaintyDeg: number): { degPerSec: number; uncertaintyDegPerSec: number } {
  return { degPerSec: (afterSignedDeg - startSignedDeg) / dtSec, uncertaintyDegPerSec: (Math.SQRT2 * uncertaintyDeg) / dtSec };
}
