import { z } from 'zod';
import {
  BatchId, CaptionAdherence, CaptionStatedOutcome, Condition, ExperimentGroup, AngleId, ObservedOutcome, ReferenceOutcome,
  SourceMode, Validity, ValidityClass, Verdict, RunMode,
} from './common';
import { AttemptStatus } from './attempt';

export const TrialResult = z.object({
  schemaVersion: z.literal(1),
  runId: z.string(),
  batchId: BatchId,
  trialId: z.string(),
  group: ExperimentGroup,
  condition: Condition,
  angleId: AngleId,
  seed: z.number().int().optional(),
  sourceMode: SourceMode.nullable(),
  acceptedAttempt: z.number().int().nullable(),
  attemptsCounted: z.number().int(),
  excludedReason: z.string().nullable(),
  reference: ReferenceOutcome,
  captionStatedOutcome: CaptionStatedOutcome,
  observed: ObservedOutcome,
  observedBy: z.enum(['HUMAN', 'NONE']),
  startState: z.enum(['PRESERVED', 'NOT_PRESERVED', 'UNCERTAIN', 'NOT_MEASURED']),
  validity: Validity,
  validityClass: ValidityClass,
  validityReasons: z.array(z.string()),
  physicalAnomalies: z.array(z.string()),
  verdict: Verdict,
  verdictReason: z.string(),
  captionAdherence: CaptionAdherence,
  captionCorrectness: z.enum(['CORRECT', 'INCORRECT', 'UNKNOWN']).optional(),
  provenanceFlags: z.array(z.string()),
  decisionLogicVersion: z.string(),
});
export type TrialResult = z.infer<typeof TrialResult>;

export const ConditionCounts = z.object({
  planned: z.number().int(), excluded: z.number().int(), authorized: z.number().int(), attempted: z.number().int(),
  completed: z.number().int(), unattempted: z.number().int(),
  valid: z.number().int(), invalid: z.number().int(), validityUnknown: z.number().int(),
  invalidInitialCondition: z.number().int(), invalidConditionBroken: z.number().int(),
  withPhysicalAnomaly: z.number().int(),
  recover: z.number().int(), topple: z.number().int(), staysTilted: z.number().int(), other: z.number().int(), observedUnknown: z.number().int(),
  consistent: z.number().int(), contradiction: z.number().int(), verdictUnknown: z.number().int(),
  adhered: z.number().int(), notAdhered: z.number().int(),
  live: z.number().int(), liveManual: z.number().int(),
  flipPatternBySeed: z.record(z.string(), z.string()),
});
export type ConditionCounts = z.infer<typeof ConditionCounts>;

export const Summary = z.object({
  schemaVersion: z.literal(1),
  runId: z.string(),
  mode: RunMode,
  attempts: z.object({
    authorizedCap: z.number().int(),
    counted: z.number().int(),
    byStatus: z.record(AttemptStatus, z.number().int()),
    pilotCounted: z.number().int(),
  }),
  primary: z.object({ OPEN: ConditionCounts, REASONER: ConditionCounts, GROUNDED: ConditionCounts }),
  contradictionStretch: z.object({
    planned: z.number().int(), completed: z.number().int(), followedCaption: z.number().int(),
    followedStartState: z.number().int(), neither: z.number().int(), notDecisive: z.number().int(),
  }).optional(),
  seedRepeat: z.record(z.string(), z.record(z.string(), ConditionCounts)).optional(),
  reasonerCaption: z.object({ correct: z.number().int(), incorrect: z.number().int(), unknown: z.number().int() }).optional(),
  trialLevel: z.record(z.string(), z.string()),
  hashes: z.object({ batchResultsSha256: z.record(z.string(), z.string()), primaryResultsSha256: z.string() }),
  limitations: z.array(z.string()),
});
export type Summary = z.infer<typeof Summary>;

export const Checkpoint = z.object({
  label: z.string(), at: z.string(), primaryBatchIds: z.array(z.string()),
  batchResultsSha256: z.record(z.string(), z.string()), primaryResultsSha256: z.string(),
});
export type Checkpoint = z.infer<typeof Checkpoint>;
