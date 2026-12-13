import { describe, expect, it } from 'vitest';
import { classifyStartState, type EarlyFrame } from '../src/core/startState';

const box = { widthCm: 10, heightCm: 20 };
const T = (i: 0 | 1 | 2) => i / 24;
const m = (i: 0 | 1 | 2, a: number): EarlyFrame => ({ frameIndex: i, timestampSec: T(i), timestampSource: 'PTS', measurable: true, signedAngleDeg: a, uncertaintyDeg: 1 });
const u = (i: 0 | 1 | 2, r: EarlyFrame['unmeasurableReason']): EarlyFrame => ({ frameIndex: i, timestampSec: T(i), timestampSource: 'PTS', measurable: false, ...(r ? { unmeasurableReason: r } : {}) });
const run = (angle: number, frames: EarlyFrame[]) =>
  classifyStartState({ box, thresholdDeg: 26.565, thresholdIntervalDeg: [26.222, 26.91], toleranceDeg: 3, conditioning: { signedAngleDeg: angle, uncertaintyDeg: 1 }, frames });

describe('G.5 start-state classification', () => {
  it('S7 preserved', () => { const r = run(41.565, [m(0, 41.6), m(1, 42.5), m(2, 45.0)]); expect(r.classification).toBe('PRESERVED'); });
  it('S4 frame0 offset', () => { const r = run(41.565, [m(0, 34), m(1, 34.5), m(2, 36)]); expect(r.classification).toBe('NOT_PRESERVED'); expect(r.reasons).toContain('FRAME0_OFFSET'); });
  it('S4 early jump on frame 1', () => { const r = run(21.565, [m(0, 21.5), m(1, 14), m(2, 13)]); expect(r.reasons).toContain('EARLY_FRAME_JUMP'); expect(r.classification).toBe('NOT_PRESERVED'); });
  it('S3 crossed threshold', () => { const r = run(21.565, [m(0, 21.5), m(1, 29.5), m(2, 31)]); expect(r.reasons).toContain('CROSSED_THRESHOLD'); });
  it('S2 sign flip', () => { const r = run(21.565, [m(0, 21.5), m(1, -20), m(2, -22)]); expect(r.reasons).toContain('SIGN_FLIP'); });
  it('S1 deformed', () => { const r = run(41.565, [m(0, 41.6), u(1, 'BOX_DEFORMED')]); expect(r.reasons).toContain('DEFORMED_AT_START'); expect(r.classification).toBe('NOT_PRESERVED'); });
  it('S6 uncertain band', () => { const r = run(41.565, [m(0, 41.6), m(1, 46.5), m(2, 49)]); expect(r.classification).toBe('UNCERTAIN'); expect(r.reasons).toContain('WITHIN_MEASUREMENT_UNCERTAINTY'); });
  it('S5 insufficient frames', () => { const r = run(41.565, [m(0, 41.6), u(1, 'BLUR'), u(2, 'FRAME_MISSING')]); expect(r.classification).toBe('UNCERTAIN'); expect(r.reasons).toContain('INSUFFICIENT_FRAMES'); });
  it('S6 overlaps threshold', () => { const r = run(31.565, [m(0, 27.5), m(1, 27.6), m(2, 27.9)]); expect(r.classification).toBe('UNCERTAIN'); });
  it('records residuals for measured frames', () => { const r = run(41.565, [m(0, 41.6), m(1, 42.5), m(2, 45.0)]); expect(r.frames[1]?.expectedFreeMotionDeg).toBeCloseTo(0.865, 2); });
});
