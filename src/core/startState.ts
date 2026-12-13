// Start-state classification, rules S1..S7 of spec 4.7. Pure.
import { expectedFreeMotionDeg } from './physics';
import type { StartStateRecord } from './schemas/evaluation';

export const START_STATE_RULE_VERSION = 'startstate-1.0';

export interface EarlyFrame {
  frameIndex: 0 | 1 | 2;
  timestampSec: number | null;
  timestampSource: 'PTS' | 'INDEX_OVER_FPS' | 'NONE';
  measurable: boolean;
  unmeasurableReason?: 'BOX_ABSENT' | 'BOX_DEFORMED' | 'BLUR' | 'OCCLUDED' | 'FRAME_MISSING';
  signedAngleDeg?: number;
  uncertaintyDeg?: number;
}

export interface StartStateInput {
  box: { widthCm: number; heightCm: number };
  thresholdDeg: number;
  thresholdIntervalDeg: [number, number];
  toleranceDeg: number;
  conditioning: { signedAngleDeg: number; uncertaintyDeg: number };
  frames: EarlyFrame[];
  fallbackFps?: number;
}

export interface StartStateOutput {
  classification: StartStateRecord['classification'];
  reasons: string[];
  frames: StartStateRecord['frames'];
}

export function classifyStartState(inp: StartStateInput): StartStateOutput {
  const fps = inp.fallbackFps ?? 24;
  const inMag = Math.abs(inp.conditioning.signedAngleDeg);
  const inSign = Math.sign(inp.conditioning.signedAngleDeg);
  const d0 = Math.abs(inMag - inp.thresholdDeg);
  const dir = inMag >= inp.thresholdDeg ? 1 : -1;
  const [tLo, tHi] = inp.thresholdIntervalDeg;
  const inputAbove = inMag >= inp.thresholdDeg;

  const out: StartStateRecord['frames'] = [];
  const meas: Array<{ k: 0 | 1 | 2; r: number; c: number; lo: number; hi: number; sign: number }> = [];
  let deformed = false;

  for (const f of inp.frames) {
    const rec: StartStateRecord['frames'][number] = {
      frameIndex: f.frameIndex,
      timestampSec: f.timestampSec,
      timestampSource: f.timestampSource,
      measurable: f.measurable && f.signedAngleDeg !== undefined && f.uncertaintyDeg !== undefined,
    };
    if (f.unmeasurableReason) rec.unmeasurableReason = f.unmeasurableReason;
    if (f.unmeasurableReason === 'BOX_ABSENT' || f.unmeasurableReason === 'BOX_DEFORMED') deformed = true;
    if (rec.measurable && f.signedAngleDeg !== undefined && f.uncertaintyDeg !== undefined) {
      const t = f.timestampSec ?? f.frameIndex / fps;
      const expectedMove = dir * expectedFreeMotionDeg(inp.box, d0, t);
      const e = inMag + expectedMove;
      const mag = Math.abs(f.signedAngleDeg);
      const r = mag - e;
      const c = inp.conditioning.uncertaintyDeg + f.uncertaintyDeg;
      rec.expectedFreeMotionDeg = expectedMove;
      rec.residualDeg = r;
      rec.combinedUncertaintyDeg = c;
      meas.push({ k: f.frameIndex, r, c, lo: mag - f.uncertaintyDeg, hi: mag + f.uncertaintyDeg, sign: Math.sign(f.signedAngleDeg) });
    }
    out.push(rec);
  }

  const done = (classification: StartStateOutput['classification'], reasons: string[]): StartStateOutput => ({ classification, reasons, frames: out });

  // S1
  if (deformed) return done('NOT_PRESERVED', ['S1', 'DEFORMED_AT_START']);
  // S2
  if (meas.some((m) => m.sign !== 0 && inSign !== 0 && m.sign !== inSign)) return done('NOT_PRESERVED', ['S2', 'SIGN_FLIP']);
  // S3: interval wholly on the other side of the threshold interval
  if (meas.some((m) => (inputAbove ? m.hi < tLo : m.lo > tHi))) return done('NOT_PRESERVED', ['S3', 'CROSSED_THRESHOLD']);
  // S4
  const s4 = meas.find((m) => Math.abs(m.r) - m.c > inp.toleranceDeg);
  if (s4) return done('NOT_PRESERVED', ['S4', s4.k === 0 ? 'FRAME0_OFFSET' : 'EARLY_FRAME_JUMP']);
  // S5
  if (meas.length < 2) return done('UNCERTAIN', ['S5', 'INSUFFICIENT_FRAMES']);
  // S6
  const reasons: string[] = [];
  if (meas.some((m) => Math.abs(m.r) > inp.toleranceDeg)) reasons.push('WITHIN_MEASUREMENT_UNCERTAINTY');
  if (meas.some((m) => m.lo <= tHi && m.hi >= tLo)) reasons.push('UNCERTAINTY_OVERLAPS_THRESHOLD');
  if (reasons.length > 0) return done('UNCERTAIN', ['S6', ...reasons]);
  // S7
  return done('PRESERVED', ['S7']);
}
