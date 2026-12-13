import { describe, expect, it } from 'vitest';
import { expectedFreeMotionDeg, flipPushDegPerSec, planAngles, referenceOutcome, thresholdDeg, thresholdIntervalDeg } from '../src/core/physics';
import { signedTiltFromPoints } from '../src/core/angle';
import { freeMotionCheck, stillnessCheck } from '../src/core/captureChecks';
import { canonicalJson } from '../src/core/canonical';

const box = { widthCm: 10, heightCm: 20 };
const ok = (id: string) => ({ id: id as never, status: 'SUPPORTED' as const });
const req = ['START_NEAR_REST', 'RIGID_BODY'] as never[];
const sup = [ok('START_NEAR_REST'), ok('RIGID_BODY')];
const pt = (xPx: number, yPx: number) => ({ xPx, yPx });

describe('G.1 threshold, planning, reference', () => {
  it('threshold', () => {
    expect(thresholdDeg(7, 30)).toBeCloseTo(13.134, 2);
    expect(thresholdDeg(10, 20)).toBeCloseTo(26.565, 2);
    expect(thresholdDeg(12, 20)).toBeCloseTo(30.964, 2);
  });
  it('threshold interval', () => {
    const a = thresholdIntervalDeg({ widthCm: 7, heightCm: 30, dimensionUncertaintyCm: 0.1 });
    expect(a[0]).toBeCloseTo(12.911, 2); expect(a[1]).toBeCloseTo(13.358, 2);
    const b = thresholdIntervalDeg({ ...box, dimensionUncertaintyCm: 0.1 });
    expect(b[0]).toBeCloseTo(26.222, 2); expect(b[1]).toBeCloseTo(26.91, 2);
  });
  it('rejects bad uncertainty and non-finite dims', () => {
    expect(() => thresholdIntervalDeg({ ...box, dimensionUncertaintyCm: 0 })).toThrow();
    expect(() => thresholdIntervalDeg({ ...box, dimensionUncertaintyCm: 1.5 })).toThrow();
    expect(() => thresholdDeg(NaN, 20)).toThrow();
    expect(() => thresholdDeg(-1, 20)).toThrow();
    expect(() => thresholdDeg(Infinity, 20)).toThrow();
  });
  it('planAngles', () => {
    const p = planAngles(26.565, 5);
    [11.565, 21.565, 31.565, 41.565].forEach((v, i) => expect(p[i]).toBeCloseTo(v, 3));
    expect(() => planAngles(13.134, 5)).toThrow();
  });
  const th: [number, number] = [26.222, 26.91];
  it('reference outcomes', () => {
    expect(referenceOutcome([10.565, 12.565], th, sup, req).reference).toBe('RECOVER');
    expect(referenceOutcome([30.565, 32.565], th, sup, req).reference).toBe('TOPPLE');
    expect(referenceOutcome([25.9, 27.9], th, sup, req).reference).toBe('UNKNOWN');
    expect(referenceOutcome([30, 32], th, [ok('RIGID_BODY'), { id: 'START_NEAR_REST', status: 'UNKNOWN' }], req).reference).toBe('UNKNOWN');
    expect(referenceOutcome([30, 32], th, sup, req, false).reference).toBe('UNKNOWN');
    expect(() => referenceOutcome([30, 95], th, sup, req)).toThrow();
  });
  it('flip push', () => {
    expect(flipPushDegPerSec({ widthCm: 7, heightCm: 30 }, 8)).toBeCloseTo(35.47, 0);
    expect(flipPushDegPerSec({ widthCm: 7, heightCm: 30 }, 18)).toBeCloseTo(33.62, 0);
    expect(flipPushDegPerSec(box, 11.565)).toBeCloseTo(121.34, 0);
    expect(flipPushDegPerSec(box, 41.565)).toBeCloseTo(121.34, 0);
    expect(flipPushDegPerSec(box, 21.565)).toBeCloseTo(40.55, 0);
  });
});

describe('G.2 signed tilt', () => {
  it('cases', () => {
    expect(signedTiltFromPoints({ tableLeft: pt(0, 100), tableRight: pt(200, 100), edgeNear: pt(100, 100), edgeFar: pt(100, 0) })).toBeCloseTo(0, 3);
    expect(signedTiltFromPoints({ tableLeft: pt(0, 100), tableRight: pt(200, 100), edgeNear: pt(100, 100), edgeFar: pt(136.397, 0) })).toBeCloseTo(20, 2);
    expect(signedTiltFromPoints({ tableLeft: pt(0, 100), tableRight: pt(200, 100), edgeNear: pt(100, 100), edgeFar: pt(63.603, 0) })).toBeCloseTo(-20, 2);
  });
  it('rotated camera cancels', () => {
    const r = (p: { xPx: number; yPx: number }) => { const a = 5 * Math.PI / 180; return pt(p.xPx * Math.cos(a) - p.yPx * Math.sin(a), p.xPx * Math.sin(a) + p.yPx * Math.cos(a)); };
    expect(signedTiltFromPoints({ tableLeft: r(pt(0, 100)), tableRight: r(pt(200, 100)), edgeNear: r(pt(100, 100)), edgeFar: r(pt(136.397, 0)) })).toBeCloseTo(20, 2);
  });
  it('rejects short segments', () => {
    expect(() => signedTiltFromPoints({ tableLeft: pt(0, 100), tableRight: pt(200, 100), edgeNear: pt(100, 100), edgeFar: pt(100, 50) })).toThrow();
    expect(() => signedTiltFromPoints({ tableLeft: pt(0, 100), tableRight: pt(50, 100), edgeNear: pt(100, 100), edgeFar: pt(100, 0) })).toThrow();
  });
});

describe('G.3 free motion', () => {
  it('values', () => {
    expect(expectedFreeMotionDeg(box, 5, 1 / 24)).toBeCloseTo(0.288, 2);
    expect(expectedFreeMotionDeg(box, 5, 2 / 24)).toBeCloseTo(1.187, 2);
    expect(expectedFreeMotionDeg(box, 15, 1 / 24)).toBeCloseTo(0.865, 2);
    expect(expectedFreeMotionDeg(box, 15, 2 / 24)).toBeCloseTo(3.56, 2);
    expect(expectedFreeMotionDeg(box, 5, 0.1)).toBeCloseTo(1.737, 2);
    expect(expectedFreeMotionDeg(box, 15, 0.1)).toBeCloseTo(5.212, 2);
  });
});

describe('G.4 capture checks', () => {
  const base = { box, thresholdDeg: 26.565, startAbsDeg: 41.565, dtSec: 0.1, toleranceDeg: 3, combinedUncertaintyDeg: 2 };
  it('stillness', () => {
    expect(stillnessCheck(41.4, 41.6, 1).result).toBe('PASS');
    expect(stillnessCheck(38.0, 41.6, 1).result).toBe('FAIL');
  });
  it('free motion', () => {
    expect(freeMotionCheck({ ...base, afterAbsDeg: 46.5 }).result).toBe('PASS');
    expect(freeMotionCheck({ ...base, afterAbsDeg: 51.5 }).result).toBe('UNCERTAIN');
    expect(freeMotionCheck({ ...base, afterAbsDeg: 55.0 }).result).toBe('FAIL');
  });
});

describe('canonical json', () => {
  it('is key-order independent', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(() => canonicalJson({ a: NaN })).toThrow();
  });
});
