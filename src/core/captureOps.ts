// Capture registration, measurement, checks and oracle (spec 4.1-4.3, Phase 2).
import { existsSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { buildReading, type ReadingArgs } from './angle';
import { angularVelocityEstimate, freeMotionCheck, stillnessCheck } from './captureChecks';
import { ensureDir, readJson, writeFileAtomic, writeJsonAtomic } from './fsio';
import { sha256File } from './hash';
import { captureDir, captureProtocolVersion, loadCapture, loadProtocolAny, oraclePath, protocolDraftPath, protocolPath } from './layout';
import { binaryAvailable, extractAndCropFrame } from './media';
import { experimentDir } from './protocolOps';
import { syntheticOracle } from './syntheticExploratory';
import { flipPushDegPerSec, referenceOutcome, boxToDims, thresholdDeg, thresholdIntervalDeg } from './physics';
import { syntheticBoxPng } from './png';
import type { Run } from './runDir';
import { AngleReading, CaptureInput, CaptureRecord, type OracleEntry } from './schemas/capture';
import { ALL_ASSUMPTIONS, BoxSpec, type AngleId } from './schemas/common';
import { z } from 'zod';

const Draft = z.object({
  schemaVersion: z.literal(1), angleId: z.string(), recordingPath: z.string(), recordingSha256: z.string(), recordingFps: z.number(),
  startFrameIndex: z.number().int(), startImagePath: z.string(), startImageSha256: z.string(), offsetMs: z.number(), synthetic: z.boolean().default(false),
});
const Measurements = z.object({ start: AngleReading.optional(), before: AngleReading.optional(), after: AngleReading.optional() });
export type Role = 'start' | 'before' | 'after';

const draftPath = (r: Run, a: string): string => `${captureDir(r, a)}/capture.draft.json`;
const measPath = (r: Run, a: string): string => `${captureDir(r, a)}/measurements.json`;
const inputPath = (r: Run, a: string): string => `${captureDir(r, a)}/capture.input.json`;

export interface CaptureAddArgs { angleId: AngleId; recording?: string; fps: number; startFrame: number; offsetMs?: number; synthetic?: { tiltDeg: number } }

export function captureAdd(run: Run, a: CaptureAddArgs): { startImagePath: string; sha: string } {
  if (existsSync(draftPath(run, a.angleId))) throw new Error(`capture ${a.angleId} already registered`);
  const protocol = existsSync(protocolPath(run)) || existsSync(protocolDraftPath(run)) ? loadProtocolAny(run).protocol : null;
  if (protocol?.syntheticExploratory) throw new Error('synthetic exploratory runs use rendered starts, not physical capture registration');
  const amended = captureProtocolVersion(run) === 2;
  const dir = captureDir(run, a.angleId);
  ensureDir(dir);
  const offsetMs = a.offsetMs ?? 100;
  const t = a.startFrame / a.fps;
  let recPath = '(synthetic)', recSha: string;
  if (a.synthetic) {
    if (run.info.mode !== 'mock') throw new Error('synthetic captures are allowed only in mock runs');
    writeFileAtomic(`${dir}/start.png`, syntheticBoxPng(1248, 704, a.synthetic.tiltDeg));
    writeFileAtomic(`${dir}/before.png`, syntheticBoxPng(1248, 704, a.synthetic.tiltDeg));
    writeFileAtomic(`${dir}/after.png`, syntheticBoxPng(1248, 704, a.synthetic.tiltDeg));
    recSha = sha256File(`${dir}/start.png`);
  } else {
    if (!a.recording) throw new Error('--recording is required');
    const abs = isAbsolute(a.recording) ? a.recording : resolve(a.recording);
    if (!existsSync(abs) || !statSync(abs).isFile()) throw new Error(`recording not found: ${abs}`);
    if (!binaryAvailable('ffmpeg')) throw new Error('ffmpeg is required to extract start frames (not found on PATH or PONR_FFMPEG)');
    recPath = abs;
    recSha = sha256File(abs); // original is never modified
    extractAndCropFrame(abs, t, `${dir}/start.png`);
    extractAndCropFrame(abs, t - offsetMs / 1000, `${dir}/before.png`);
    extractAndCropFrame(abs, t + offsetMs / 1000, `${dir}/after.png`);
  }
  const draft = { schemaVersion: 1 as const, angleId: a.angleId, recordingPath: recPath, recordingSha256: recSha, recordingFps: a.fps, startFrameIndex: a.startFrame, startImagePath: `captures/${a.angleId}/start.png`, startImageSha256: sha256File(`${dir}/start.png`), offsetMs, synthetic: !!a.synthetic };
  writeJsonAtomic(draftPath(run, a.angleId), draft);
  const tmpl: CaptureInput = { schemaVersion: 1, angleId: a.angleId, realObservedOutcome: 'UNKNOWN', realOutcomeLabeledBy: '', surfaceLevelDeg: null, pivotSlipObserved: false, assumptions: ALL_ASSUMPTIONS.map((id) => ({ id, status: 'UNKNOWN' as const, note: '' })) };
  if (amended) tmpl.releaseReview = { support: 'UNKNOWN', contactCleared: 'UNKNOWN', noPushOrTwist: 'UNKNOWN', note: '' };
  if (!existsSync(inputPath(run, a.angleId))) writeJsonAtomic(inputPath(run, a.angleId), tmpl);
  return { startImagePath: draft.startImagePath, sha: draft.startImageSha256 };
}

export function measureCapture(run: Run, angleId: AngleId, role: Role, args: Omit<ReadingArgs, 'frameIndex' | 'timestampSec' | 'timestampSource'>): AngleReading {
  const d = Draft.parse(readJson<unknown>(draftPath(run, angleId)));
  const idx = role === 'start' ? d.startFrameIndex : role === 'before' ? d.startFrameIndex - Math.round((d.offsetMs / 1000) * d.recordingFps) : d.startFrameIndex + Math.round((d.offsetMs / 1000) * d.recordingFps);
  const reading = buildReading({ ...args, frameIndex: idx, timestampSec: idx / d.recordingFps, timestampSource: 'INDEX_OVER_FPS' });
  const m = existsSync(measPath(run, angleId)) ? Measurements.parse(readJson<unknown>(measPath(run, angleId))) : {};
  writeJsonAtomic(measPath(run, angleId), { ...m, [role]: reading });
  return reading;
}

const DEFAULT_TOL = 3;

export function captureCheck(run: Run, angleId: AngleId, toleranceDeg = DEFAULT_TOL): CaptureRecord {
  const amended = captureProtocolVersion(run) === 2;
  if (amended && toleranceDeg !== DEFAULT_TOL) throw new Error('capture protocol v2 requires the existing 3-degree free-motion tolerance');
  const box = BoxSpec.parse(readJson<unknown>(resolve(experimentDir(), 'box.json')));
  const th = thresholdDeg(box.widthCm, box.heightCm);
  const d = Draft.parse(readJson<unknown>(draftPath(run, angleId)));
  const input = CaptureInput.parse(readJson<unknown>(inputPath(run, angleId)));
  const review = input.releaseReview;
  if (!amended && review) throw new Error('capture protocol v2 release review requires a new v2 protocol run');
  const previous = loadCapture(run, angleId);
  if (amended && previous && !previous.releaseReview) throw new Error('legacy capture evidence must be preserved; use a new v2 protocol run');
  if (amended && !review) throw new Error('capture protocol v2 requires a releaseReview in capture.input.json');
  const m = Measurements.parse(readJson<unknown>(measPath(run, angleId)));
  if (!m.start || !m.before || !m.after) throw new Error('measurements for start, before and after are all required');
  const start = m.start;
  const reasons: string[] = [];
  const still = stillnessCheck(Math.abs(m.before.signedAngleDeg), Math.abs(start.signedAngleDeg), start.uncertaintyDeg);
  if (still.result === 'FAIL') reasons.push('STILLNESS_FAILED');
  const dt = (m.after.timestampSec ?? 0) - (start.timestampSec ?? 0);
  if (!(dt > 0)) throw new Error('"after" frame must be later than the start frame');
  const fm = freeMotionCheck({ box, thresholdDeg: th, startAbsDeg: Math.abs(start.signedAngleDeg), afterAbsDeg: Math.abs(m.after.signedAngleDeg), dtSec: dt, toleranceDeg, combinedUncertaintyDeg: start.uncertaintyDeg + m.after.uncertaintyDeg });
  if (fm.result === 'FAIL') reasons.push('FREE_MOTION_FAILED');
  if (amended && fm.result === 'UNCERTAIN') reasons.push('FREE_MOTION_UNCERTAIN');
  const signOk = box.leanDirection === 'right' ? start.signedAngleDeg > 0 : start.signedAngleDeg < 0;
  if (!signOk) reasons.push('SIGN_OPPOSITE_TO_LEAN_DIRECTION');
  if (input.realOutcomeLabeledBy.trim() === '' ) reasons.push('REAL_OUTCOME_NOT_LABELED');
  // Assumption statuses come from evidence, never from approval alone.
  const assumptions = ALL_ASSUMPTIONS.map((id) => {
    const given = input.assumptions.find((x) => x.id === id) ?? { id, status: 'UNKNOWN' as const, note: '' };
    let status = given.status;
    let note = given.note;
    if (id === 'START_NEAR_REST') {
      status = still.result === 'PASS' && fm.result === 'PASS' ? 'SUPPORTED' : fm.result === 'FAIL' || still.result === 'FAIL' ? 'VIOLATED' : 'UNKNOWN';
      note = `stillness ${still.result} (delta ${still.deltaDeg.toFixed(2)} deg); free-motion ${fm.result} (residual ${fm.residualDeg.toFixed(2)} deg)`;
    }
    if (id === 'PIVOT_FIXED_NO_SLIDE' && input.pivotSlipObserved) { status = 'VIOLATED'; note = `${note} pivot slip observed`.trim(); }
    if (id === 'SURFACE_LEVEL') {
      if (input.surfaceLevelDeg === null) status = status === 'VIOLATED' ? status : 'UNKNOWN';
      else if (Math.abs(input.surfaceLevelDeg) > 1) status = 'VIOLATED';
    }
    if (status === 'SUPPORTED' && note.trim().length < 8) { status = 'UNKNOWN'; note = `${note} [downgraded: SUPPORTED needs a written evidence note]`.trim(); }
    return { id, status, note };
  });
  if (review) {
    if (review.contactCleared === 'VIOLATED') reasons.push('CONTACT_NOT_CLEARED');
    if (review.noPushOrTwist === 'VIOLATED') reasons.push('PUSH_OR_TWIST_OBSERVED');
    if (review.support === 'UNKNOWN' || review.contactCleared === 'UNKNOWN' ||
        review.noPushOrTwist === 'UNKNOWN' || review.note.trim().length < 8) reasons.push('RELEASE_REVIEW_UNCERTAIN');
    if (assumptions.find((a) => a.id === 'PIVOT_FIXED_NO_SLIDE')?.status !== 'SUPPORTED') reasons.push('FIXED_PIVOT_NOT_SUPPORTED');
  }
  const rec: CaptureRecord = {
    schemaVersion: 1, angleId, targetAngleDeg: 0, recordingPath: d.recordingPath, recordingSha256: d.recordingSha256, recordingFps: d.recordingFps,
    startFrameIndex: d.startFrameIndex, startImagePath: d.startImagePath, startImageSha256: d.startImageSha256, start,
    stillness: { before: m.before, deltaDeg: still.deltaDeg, result: still.result },
    freeMotion: { after: m.after, expectedChangeDeg: fm.expectedChangeDeg, residualDeg: fm.residualDeg, result: fm.result },
    ...(() => { const v = angularVelocityEstimate(start.signedAngleDeg, m.after.signedAngleDeg, dt, start.uncertaintyDeg); return { angularVelocityDegPerSec: v.degPerSec, angularVelocityUncertaintyDegPerSec: v.uncertaintyDegPerSec }; })(),
    surfaceLevelDeg: input.surfaceLevelDeg, pivotSlipObserved: input.pivotSlipObserved, realObservedOutcome: input.realObservedOutcome, realOutcomeLabeledBy: input.realOutcomeLabeledBy,
    ...(review ? { releaseReview: review } : {}),
    assumptions, captureValid: reasons.length === 0, captureInvalidReasons: reasons,
  };
  try { const p = loadProtocolAny(run).protocol; rec.targetAngleDeg = p.targetAngleDeg[angleId]; } catch { /* protocol may not exist yet */ }
  writeJsonAtomic(`${captureDir(run, angleId)}/capture.json`, CaptureRecord.parse(rec));
  return rec;
}

export function computeOracle(run: Run): { entries: OracleEntry[]; warnings: string[] } {
  if (existsSync(protocolPath(run)) || existsSync(protocolDraftPath(run))) {
    const { protocol } = loadProtocolAny(run);
    if (protocol.syntheticExploratory) {
      const entries = syntheticOracle(protocol);
      writeJsonAtomic(oraclePath(run), { schemaVersion: 1, entries, warnings: [] });
      return { entries, warnings: [] };
    }
  }
  const amended = captureProtocolVersion(run) === 2;
  const box = BoxSpec.parse(readJson<unknown>(resolve(experimentDir(), 'box.json')));
  const th = thresholdDeg(box.widthCm, box.heightCm);
  const thInt = thresholdIntervalDeg(boxToDims(box));
  const entries: OracleEntry[] = [];
  const warnings: string[] = [];
  const angles: AngleId[] = ['A1', 'A2', 'A3', 'A4'];
  for (const a of angles) {
    const cap = loadCapture(run, a);
    if (!cap) continue;
    const mag = Math.abs(cap.start.signedAngleDeg);
    const u = cap.start.uncertaintyDeg;
    const interval: [number, number] = [Math.max(0, mag - u), Math.min(90, mag + u)];
    const signOk = box.leanDirection === 'right' ? cap.start.signedAngleDeg > 0 : cap.start.signedAngleDeg < 0;
    const ref = referenceOutcome(interval, thInt, cap.assumptions, ALL_ASSUMPTIONS, signOk);
    if (Boolean(cap.releaseReview) !== amended) {
      ref.reference = 'UNKNOWN';
      ref.reason = 'CAPTURE_PROTOCOL_VERSION_MISMATCH';
    }
    if (!cap.captureValid && ref.reference !== 'UNKNOWN') { ref.reference = 'UNKNOWN'; ref.reason = `CAPTURE_INVALID:${cap.captureInvalidReasons.join(',')}`; }
    if (ref.reference !== 'UNKNOWN' && cap.realObservedOutcome !== ref.reference) {
      warnings.push(`${a}: real outcome ${cap.realObservedOutcome} disagrees with reference ${ref.reference}`);
    }
    entries.push({ angleId: a, signedMeasuredAngleDeg: cap.start.signedAngleDeg, magnitudeDeg: mag, angleIntervalDeg: interval, signMatchesLeanDirection: signOk, reference: ref.reference, referenceReason: ref.reason, flipPushDegPerSec: flipPushDegPerSec(box, mag) });
  }
  const mags = Object.fromEntries(entries.map((e) => [e.angleId, e.magnitudeDeg]));
  const order = [mags['A1'], mags['A2'], th, mags['A3'], mags['A4']].filter((x): x is number => x !== undefined);
  for (let i = 1; i < order.length; i++) if ((order[i] as number) <= (order[i - 1] as number)) { warnings.push('ORDER_VIOLATION: measured angles must satisfy A1 < A2 < threshold < A3 < A4'); break; }
  writeJsonAtomic(oraclePath(run), { schemaVersion: 1, entries, warnings });
  return { entries, warnings };
}
