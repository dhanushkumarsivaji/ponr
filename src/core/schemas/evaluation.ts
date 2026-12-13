import { z } from 'zod';
import { ConditionFlag, ObservedOutcome, PhysicalAnomaly, finite } from './common';
import { AngleReading } from './capture';

export const StartStateRecord = z.object({
  schemaVersion: z.literal(1),
  trialId: z.string(),
  attemptNumber: z.number().int(),
  conditioning: z.object({ signedAngleDeg: finite, uncertaintyDeg: finite, imageSha256: z.string() }),
  frames: z.array(z.object({
    frameIndex: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    timestampSec: finite.nullable(),
    timestampSource: z.enum(['PTS', 'INDEX_OVER_FPS', 'NONE']),
    measurable: z.boolean(),
    unmeasurableReason: z.enum(['BOX_ABSENT', 'BOX_DEFORMED', 'BLUR', 'OCCLUDED', 'FRAME_MISSING']).optional(),
    reading: AngleReading.optional(),
    expectedFreeMotionDeg: finite.optional(),
    residualDeg: finite.optional(),
    combinedUncertaintyDeg: finite.optional(),
  })),
  classification: z.enum(['PRESERVED', 'NOT_PRESERVED', 'UNCERTAIN']),
  classificationReasons: z.array(z.string()),
  ruleVersion: z.string(),
});
export type StartStateRecord = z.infer<typeof StartStateRecord>;

export const JudgeObservation = z.object({
  schemaVersion: z.literal(1),
  trialId: z.string(),
  attemptNumber: z.number().int(),
  judgeModel: z.string(),
  rubricSha256: z.string(),
  frameIndices: z.array(z.number().int()),
  observed: ObservedOutcome,
  observedUnknownReason: z.string().optional(),
  conditionFlags: z.array(ConditionFlag),
  physicalAnomalies: z.array(PhysicalAnomaly),
  evidenceFrameIndices: z.array(z.number().int()),
  rationale: z.string(),
  requestSha256: z.string(),
});
export type JudgeObservation = z.infer<typeof JudgeObservation>;

export const HumanReview = z.object({
  schemaVersion: z.literal(1),
  trialId: z.string(),
  attemptNumber: z.number().int(),
  version: z.number().int().positive(),
  reviewer: z.string().min(1),
  /** Reference labels (condition, caption, angle, threshold, reference) were withheld from the review screens. NOT a blindness claim. */
  referenceWithheld: z.literal(true),
  /** Honest independence record: the reviewer may know the experimental setup. */
  reviewerHadPriorKnowledgeOfSetup: z.boolean().default(true),
  enteredVia: z.enum(['CLI', 'JSON_IMPORT', 'WEB']),
  observed: ObservedOutcome,
  observedUnknownReason: z.string().optional(),
  conditionFlags: z.array(ConditionFlag),
  physicalAnomalies: z.array(PhysicalAnomaly),
  evidenceSufficient: z.boolean(),
  evidenceFrameIndices: z.array(z.number().int()),
  note: z.string().optional(),
  judgeLabelAtReview: ObservedOutcome.nullable(),
  agreesWithJudge: z.boolean().nullable(),
  reviewedAt: z.string(),
});
export type HumanReview = z.infer<typeof HumanReview>;
