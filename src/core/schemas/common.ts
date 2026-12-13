import { z } from 'zod';

export const finite = z.number().refine(Number.isFinite, 'must be finite');
export const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/, 'sha256 hex');
export const isoTime = z.string().min(10);

export const RunMode = z.enum(['live', 'mock', 'replay']);
export type RunMode = z.infer<typeof RunMode>;
export const SourceMode = z.enum(['live', 'live-manual', 'replay', 'mock']);
export type SourceMode = z.infer<typeof SourceMode>;
export const Condition = z.enum(['OPEN', 'REASONER', 'GROUNDED', 'CONTRADICTORY']);
export type Condition = z.infer<typeof Condition>;
export const ExperimentGroup = z.enum(['PRIMARY', 'CONTRADICTION_STRETCH', 'SEED_REPEAT']);
export type ExperimentGroup = z.infer<typeof ExperimentGroup>;
export const BatchId = z.enum(['B1A', 'B1B', 'B2', 'B3', 'B4']);
export type BatchId = z.infer<typeof BatchId>;
export const AngleId = z.enum(['A1', 'A2', 'A3', 'A4']);
export type AngleId = z.infer<typeof AngleId>;
export const ANGLE_IDS: AngleId[] = ['A1', 'A2', 'A3', 'A4'];
export const ReferenceOutcome = z.enum(['RECOVER', 'TOPPLE', 'UNKNOWN']);
export type ReferenceOutcome = z.infer<typeof ReferenceOutcome>;
export const ObservedOutcome = z.enum(['RECOVER', 'TOPPLE', 'STAYS_TILTED', 'OTHER', 'UNKNOWN']);
export type ObservedOutcome = z.infer<typeof ObservedOutcome>;
export const CaptionStatedOutcome = z.enum(['RECOVER', 'TOPPLE', 'NONE', 'UNKNOWN']);
export type CaptionStatedOutcome = z.infer<typeof CaptionStatedOutcome>;
export const Validity = z.enum(['VALID', 'INVALID', 'UNKNOWN']);
export type Validity = z.infer<typeof Validity>;
export const ValidityClass = z.enum(['NONE', 'INITIAL_CONDITION', 'CONDITION_BROKEN_DURING_CLIP', 'INSUFFICIENT_EVIDENCE']);
export type ValidityClass = z.infer<typeof ValidityClass>;
export const Verdict = z.enum(['CONSISTENT', 'CONTRADICTION', 'UNKNOWN', 'INVALID']);
export type Verdict = z.infer<typeof Verdict>;
export const CaptionAdherence = z.enum(['ADHERED', 'NOT_ADHERED', 'NOT_APPLICABLE', 'UNKNOWN']);
export type CaptionAdherence = z.infer<typeof CaptionAdherence>;
export const AssumptionId = z.enum([
  'RIGID_BODY', 'MASS_DISTRIBUTION_KNOWN', 'PIVOT_FIXED_NO_SLIDE', 'SURFACE_LEVEL',
  'NO_EXTERNAL_FORCE_AFTER_RELEASE', 'START_NEAR_REST', 'CAMERA_SIDE_ON',
]);
export type AssumptionId = z.infer<typeof AssumptionId>;
export const ALL_ASSUMPTIONS: AssumptionId[] = AssumptionId.options;

export const ConditionFlag = z.enum(['EXTERNAL_SUPPORT_OR_FORCE', 'CAMERA_CUT_OR_SCENE_CHANGE', 'OBJECT_REPLACED_OR_DUPLICATED']);
export const PhysicalAnomaly = z.enum([
  'NON_RIGID_DEFORMATION', 'FLOATING_OR_HANGING', 'SELF_PROPELLED_MOTION', 'PASSES_THROUGH_SURFACE', 'OTHER_ANOMALY',
]);
export const ObservedUnknownReason = z.enum(['CLIP_ENDS_MID_MOTION', 'OCCLUDED', 'NOT_REVIEWED', 'REVIEWER_UNSURE']);

export const Pt = z.object({ xPx: finite, yPx: finite });
export type Pt = z.infer<typeof Pt>;

export const RunInfo = z.object({
  schemaVersion: z.literal(1),
  runId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  mode: RunMode,
  createdAt: isoTime,
  supersedesRunId: z.string().optional(),
  originalRunId: z.string().optional(),
});
export type RunInfo = z.infer<typeof RunInfo>;

export const BoxSpec = z
  .object({
    widthCm: finite.refine((v) => v > 0),
    heightCm: finite.refine((v) => v > 0),
    depthCm: finite.optional(),
    dimensionUncertaintyCm: finite,
    massNote: z.string(),
    leanDirection: z.enum(['left', 'right']),
    measurementMethod: z.string(),
  })
  .refine((b) => b.dimensionUncertaintyCm > 0 && b.dimensionUncertaintyCm <= 0.1 * Math.min(b.widthCm, b.heightCm), {
    message: 'dimensionUncertaintyCm must satisfy 0 < u <= 0.1 * min(width, height)',
    path: ['dimensionUncertaintyCm'],
  });
export type BoxSpec = z.infer<typeof BoxSpec>;
