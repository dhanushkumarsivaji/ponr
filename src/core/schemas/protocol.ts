import { z } from 'zod';
import { AngleId, AssumptionId, BatchId, BoxSpec, Condition, ExperimentGroup, ReferenceOutcome, CaptionStatedOutcome, RunMode, finite, isoTime, sha256Hex } from './common';

export const PlannedSlot = z.object({
  trialId: z.string(),
  batchId: BatchId,
  group: ExperimentGroup,
  condition: Condition,
  angleId: AngleId,
  seed: z.number().int().optional(),
  order: z.number().int(),
});
export type PlannedSlot = z.infer<typeof PlannedSlot>;

const tri = z.union([z.boolean(), z.literal('UNKNOWN')]);

export const ProviderFacts = z.object({
  name: z.string(),
  model: z.string(),
  path: z.enum(['HTTP_CLIP', 'LIVE_SESSION', 'MANUAL', 'MOCK']),
  frame0IsConditioningImage: tri,
  aspectRatioPreserved: tri,
  rewritesCaption: tri,
  finalCaptionVisible: tri,
  seedSupported: tri,
  idempotencyKeySupported: tri,
  jobLookupSupported: tri,
});
export type ProviderFacts = z.infer<typeof ProviderFacts>;

const SyntheticStart = z.object({
  startImagePath: z.string(),
  startImageSha256: sha256Hex,
  signedAngleDeg: finite,
  angleUncertaintyDeg: finite,
});

export const SyntheticExploratory = z.object({
  provenance: z.literal('SYNTHETIC_RENDERED_START'),
  generator: z.literal('syntheticBoxPng'),
  attemptCap: z.literal(6),
  starts: z.object({ A1: SyntheticStart, A4: SyntheticStart }),
});
export type SyntheticExploratory = z.infer<typeof SyntheticExploratory>;

export const Protocol = z.object({
  schemaVersion: z.literal(1),
  captureProtocolVersion: z.literal(2).optional(),
  syntheticExploratory: SyntheticExploratory.optional(),
  runId: z.string(),
  mode: RunMode,
  frozenAt: isoTime.optional(),
  frozenBy: z.array(z.string()).optional(),
  box: BoxSpec,
  thresholdDeg: finite,
  thresholdIntervalDeg: z.tuple([finite, finite]),
  deltaDeg: finite,
  targetAngleDeg: z.record(AngleId, finite),
  clipDurationSec: finite,
  seeds: z.array(z.number().int()),
  generationSettings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  tolerances: z.object({
    fourPointUncertaintyDeg: finite,
    directReadingUncertaintyDeg: finite,
    startDriftToleranceDeg: finite,
  }),
  requiredAssumptions: z.array(AssumptionId),
  hashes: z.object({
    baseSceneSha256: sha256Hex,
    templatesSha256: sha256Hex,
    neutralRequestSha256: sha256Hex,
    reasonerPolicySha256: sha256Hex.nullable(),
    judgeRubricSha256: sha256Hex,
    providerNotesSha256: sha256Hex,
  }),
  rubricVersion: z.string(),
  decisionLogicVersion: z.string(),
  provider: ProviderFacts,
  slots: z.array(PlannedSlot),
  batches: z.array(z.object({ batchId: BatchId, trialIds: z.array(z.string()), defaultSpareAttempts: z.number().int() })),
});
export type Protocol = z.infer<typeof Protocol>;

export const BatchTrial = z.object({
  trialId: z.string(),
  condition: Condition,
  angleId: AngleId,
  group: ExperimentGroup,
  seed: z.number().int().optional(),
  order: z.number().int(),
  captureSha256: sha256Hex,
  startImageSha256: sha256Hex,
  signedMeasuredAngleDeg: finite,
  angleIntervalDeg: z.tuple([finite, finite]),
  reference: ReferenceOutcome,
  referenceReason: z.string(),
  captionSha256: sha256Hex,
  captionStatedOutcome: CaptionStatedOutcome,
});
export const Batch = z.object({
  schemaVersion: z.literal(1),
  runId: z.string(),
  batchId: BatchId,
  protocolSha256: sha256Hex,
  frozenAt: isoTime,
  frozenBy: z.array(z.string()),
  trials: z.array(BatchTrial),
  /** Slots explicitly excluded at freeze time, with reasons. They stay visible as planned but unattempted. */
  excluded: z.array(z.object({ trialId: z.string(), reason: z.string().min(3), by: z.array(z.string()), at: isoTime })).default([]),
});
export type Batch = z.infer<typeof Batch>;

export const BudgetAuthorization = z.object({
  schemaVersion: z.literal(1),
  authId: z.string(),
  runId: z.string(),
  kind: z.enum(['EXPERIMENTAL', 'PILOT']),
  at: isoTime,
  by: z.array(z.string()),
  addsBatchIds: z.array(BatchId),
  batchSha256: z.record(z.string(), sha256Hex),
  cumulativeTrialCap: z.number().int().nonnegative(),
  cumulativeAttemptCap: z.number().int().nonnegative(),
  note: z.string(),
  prevRecordSha256: sha256Hex.nullable(),
});
export type BudgetAuthorization = z.infer<typeof BudgetAuthorization>;
