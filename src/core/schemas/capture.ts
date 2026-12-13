import { z } from 'zod';
import { AngleId, AssumptionId, ObservedOutcome, Pt, ReferenceOutcome, finite, isoTime, sha256Hex } from './common';

export const AngleReading = z.object({
  frameIndex: z.number().int().nonnegative(),
  timestampSec: finite.nullable(),
  timestampSource: z.enum(['PTS', 'INDEX_OVER_FPS', 'NONE']),
  method: z.enum(['FOUR_POINT', 'DIRECT_READING']),
  points: z.object({ table: z.tuple([Pt, Pt]), edge: z.tuple([Pt, Pt]) }).optional(),
  signedAngleDeg: finite,
  uncertaintyDeg: finite.refine((v) => v > 0),
  measuredBy: z.string(),
  measuredAt: isoTime,
});
export type AngleReading = z.infer<typeof AngleReading>;

export const AssumptionRecord = z.object({
  id: AssumptionId,
  status: z.enum(['SUPPORTED', 'VIOLATED', 'UNKNOWN']),
  note: z.string(),
});

export const ReleaseReview = z.object({
  support: z.enum(['SINGLE_FINGERTIP', 'MULTIPLE_FINGERTIPS', 'UNKNOWN']),
  contactCleared: z.enum(['SUPPORTED', 'VIOLATED', 'UNKNOWN']),
  noPushOrTwist: z.enum(['SUPPORTED', 'VIOLATED', 'UNKNOWN']),
  note: z.string(),
});
export type ReleaseReview = z.infer<typeof ReleaseReview>;

/** Human-completed capture input (before checks). */
export const CaptureInput = z.object({
  schemaVersion: z.literal(1),
  angleId: AngleId,
  realObservedOutcome: ObservedOutcome,
  realOutcomeLabeledBy: z.string(),
  surfaceLevelDeg: finite.nullable(),
  pivotSlipObserved: z.boolean(),
  releaseReview: ReleaseReview.optional(),
  assumptions: z.array(AssumptionRecord),
});
export type CaptureInput = z.infer<typeof CaptureInput>;

export const CaptureRecord = z.object({
  schemaVersion: z.literal(1),
  angleId: AngleId,
  targetAngleDeg: finite,
  recordingPath: z.string(),
  recordingSha256: sha256Hex,
  recordingFps: finite,
  startFrameIndex: z.number().int(),
  startImagePath: z.string(),
  startImageSha256: sha256Hex,
  start: AngleReading,
  stillness: z.object({ before: AngleReading, deltaDeg: finite, result: z.enum(['PASS', 'FAIL']) }),
  freeMotion: z.object({
    after: AngleReading,
    expectedChangeDeg: finite,
    residualDeg: finite,
    result: z.enum(['PASS', 'FAIL', 'UNCERTAIN']),
  }),
  angularVelocityDegPerSec: finite,
  angularVelocityUncertaintyDegPerSec: finite,
  surfaceLevelDeg: finite.nullable(),
  pivotSlipObserved: z.boolean(),
  releaseReview: ReleaseReview.optional(),
  realObservedOutcome: ObservedOutcome,
  realOutcomeLabeledBy: z.string(),
  assumptions: z.array(AssumptionRecord),
  captureValid: z.boolean(),
  captureInvalidReasons: z.array(z.string()),
});
export type CaptureRecord = z.infer<typeof CaptureRecord>;

export const OracleEntry = z.object({
  angleSource: z.literal('SYNTHETIC_CONTROLLED').optional(),
  angleId: AngleId,
  signedMeasuredAngleDeg: finite,
  magnitudeDeg: finite,
  angleIntervalDeg: z.tuple([finite, finite]),
  signMatchesLeanDirection: z.boolean(),
  reference: ReferenceOutcome,
  referenceReason: z.string(),
  flipPushDegPerSec: finite,
});
export type OracleEntry = z.infer<typeof OracleEntry>;
