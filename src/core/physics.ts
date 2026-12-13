// Pure deterministic physics oracle for a rectangular rigid box tipping about a bottom edge.
// No I/O, clock or randomness. Angles are in degrees unless the name says otherwise.
import type { AssumptionId, BoxSpec, ReferenceOutcome } from './schemas/common';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
export const GRAVITY_MPS2 = 9.81;

export interface BoxDims {
  widthCm: number;
  heightCm: number;
  dimensionUncertaintyCm?: number;
}

function assertFinitePositive(name: string, v: number): void {
  if (!Number.isFinite(v) || v <= 0) throw new Error(`${name} must be a positive finite number, got ${String(v)}`);
}

/** Critical tipping angle atan(w/h), degrees. */
export function thresholdDeg(widthCm: number, heightCm: number): number {
  assertFinitePositive('widthCm', widthCm);
  assertFinitePositive('heightCm', heightCm);
  return Math.atan(widthCm / heightCm) * DEG;
}

export function validateDimensionUncertainty(box: BoxDims): number {
  assertFinitePositive('widthCm', box.widthCm);
  assertFinitePositive('heightCm', box.heightCm);
  const u = box.dimensionUncertaintyCm;
  if (u === undefined || !Number.isFinite(u) || u <= 0) throw new Error('dimensionUncertaintyCm must be > 0');
  if (u > 0.1 * Math.min(box.widthCm, box.heightCm)) {
    throw new Error('dimensionUncertaintyCm must be <= 10% of the smaller side');
  }
  return u;
}

/** Threshold interval [atan((w-u)/(h+u)), atan((w+u)/(h-u))]. */
export function thresholdIntervalDeg(box: BoxDims): [number, number] {
  const u = validateDimensionUncertainty(box);
  const lo = Math.atan((box.widthCm - u) / (box.heightCm + u)) * DEG;
  const hi = Math.atan((box.widthCm + u) / (box.heightCm - u)) * DEG;
  if (!(lo < hi) || lo <= 0 || hi >= 90) throw new Error('threshold interval is not ordered inside 0..90 degrees');
  return [lo, hi];
}

/** A1..A4 target magnitudes = theta_c -3d, -d, +d, +3d. */
export function planAngles(thetaC: number, deltaDeg: number): [number, number, number, number] {
  if (!Number.isFinite(thetaC) || !Number.isFinite(deltaDeg)) throw new Error('non-finite input');
  if (deltaDeg < 3) throw new Error('delta must be >= 3 degrees');
  const a1 = thetaC - 3 * deltaDeg;
  const a4 = thetaC + 3 * deltaDeg;
  if (a1 < 6) throw new Error(`A1 (${a1.toFixed(3)}) below 6 degrees: choose another box or reduce delta`);
  if (a4 > 60) throw new Error(`A4 (${a4.toFixed(3)}) above 60 degrees: choose another box or reduce delta`);
  return [a1, thetaC - deltaDeg, thetaC + deltaDeg, a4];
}

export interface AssumptionStatus {
  id: AssumptionId;
  status: 'SUPPORTED' | 'VIOLATED' | 'UNKNOWN';
}

export interface ReferenceResult {
  reference: ReferenceOutcome;
  reason: string;
}

/**
 * Conservative reference. UNKNOWN on: any required assumption not SUPPORTED, sign mismatch with lean
 * direction, or any overlap between the measured magnitude interval and the threshold interval.
 */
export function referenceOutcome(
  magnitudeInterval: [number, number],
  thresholdInterval: [number, number],
  assumptions: AssumptionStatus[],
  requiredAssumptions: AssumptionId[],
  signMatchesLeanDirection = true,
): ReferenceResult {
  const [mLo, mHi] = magnitudeInterval;
  if (![mLo, mHi, ...thresholdInterval].every(Number.isFinite) || mLo > mHi) {
    throw new Error('invalid interval');
  }
  if (mLo < 0 || mHi > 90) throw new Error('angle magnitudes must be within 0..90');
  for (const id of requiredAssumptions) {
    const a = assumptions.find((x) => x.id === id);
    if (!a || a.status !== 'SUPPORTED') {
      return { reference: 'UNKNOWN', reason: `ASSUMPTION_NOT_SUPPORTED:${id}` };
    }
  }
  if (!signMatchesLeanDirection) return { reference: 'UNKNOWN', reason: 'SIGN_MISMATCH_WITH_LEAN_DIRECTION' };
  if (mHi < thresholdInterval[0]) return { reference: 'RECOVER', reason: 'MAGNITUDE_BELOW_THRESHOLD_INTERVAL' };
  if (mLo > thresholdInterval[1]) return { reference: 'TOPPLE', reason: 'MAGNITUDE_ABOVE_THRESHOLD_INTERVAL' };
  return { reference: 'UNKNOWN', reason: 'INTERVAL_OVERLAPS_THRESHOLD' };
}

/** Pivot-to-centre-of-mass distance R in metres (rectangular box, uniform). */
export function centreOfMassRadiusM(box: Pick<BoxDims, 'widthCm' | 'heightCm'>): number {
  return Math.hypot(box.widthCm, box.heightCm) / 2 / 100;
}

/** p = sqrt(3 g / (4 R)) — rate used by the linearised free-motion model from the spec. */
export function growthRate(box: Pick<BoxDims, 'widthCm' | 'heightCm'>): number {
  return Math.sqrt((3 * GRAVITY_MPS2) / (4 * centreOfMassRadiusM(box)));
}

/** offsetDeg * (cosh(p t) - 1); offsetDeg = distance from threshold. */
export function expectedFreeMotionDeg(box: Pick<BoxDims, 'widthCm' | 'heightCm'>, offsetDeg: number, tSec: number): number {
  if (!Number.isFinite(offsetDeg) || !Number.isFinite(tSec) || tSec < 0) throw new Error('invalid free-motion input');
  return offsetDeg * (Math.cosh(growthRate(box) * tSec) - 1);
}

/**
 * Informational: angular speed (deg/s) needed at the given magnitude to cross the potential barrier
 * for a box released below the threshold, or to be stopped for one above (energy argument, thin-plate
 * moment of inertia about the pivot: I = m (w^2+h^2)/3). Pure geometry, not used in decisions.
 */
export function flipPushDegPerSec(box: Pick<BoxDims, 'widthCm' | 'heightCm'>, magnitudeDeg: number): number {
  const w = box.widthCm / 100;
  const h = box.heightCm / 100;
  const R = Math.hypot(w, h) / 2;
  const thetaC = Math.atan(w / h);
  const phi = thetaC; // angle of COM from the vertical at zero tilt about the pivot corner
  const height = (theta: number): number => R * Math.cos(phi - theta); // COM height vs tilt about pivot
  const theta = magnitudeDeg * RAD;
  const peak = height(thetaC);
  const dh = Math.abs(peak - height(theta));
  const I = (w * w + h * h) / 3; // per unit mass
  const omega = Math.sqrt((2 * GRAVITY_MPS2 * dh) / I);
  return omega * DEG;
}

export function boxToDims(box: BoxSpec): BoxDims {
  return { widthCm: box.widthCm, heightCm: box.heightCm, dimensionUncertaintyCm: box.dimensionUncertaintyCm };
}
