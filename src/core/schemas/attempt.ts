import { z } from 'zod';
import { BatchId, SourceMode, finite, sha256Hex } from './common';

export const AttemptStatus = z.enum([
  'PLANNED', 'SUBMITTING', 'SUBMITTED', 'SUBMIT_AMBIGUOUS', 'NOT_RECEIVED', 'SUCCEEDED', 'FAILED', 'TIMED_OUT', 'CANCELLED',
]);
export type AttemptStatus = z.infer<typeof AttemptStatus>;

export const AttemptRecord = z.object({
  schemaVersion: z.literal(1),
  runId: z.string(),
  batchId: z.union([BatchId, z.literal('PILOT')]),
  trialId: z.string(),
  attemptNumber: z.number().int().positive(),
  sourceMode: SourceMode,
  status: AttemptStatus,
  authId: z.string(),
  isRetryOf: z.number().int().optional(),
  retryReason: z.string().optional(),
  provider: z.string(),
  model: z.string(),
  idempotencyKey: z.string().nullable(),
  providerJobId: z.string().optional(),
  requestSummary: z.record(z.string(), z.unknown()),
  requestBytes: z.number().int(),
  submittingAt: z.string().optional(),
  submittedAt: z.string().optional(),
  completedAt: z.string().optional(),
  latencyMs: finite.optional(),
  errorCode: z.string().optional(),
  errorMessage: z.string().optional(),
  reconciliation: z.object({
    at: z.string(), by: z.string(), outcome: z.enum(['JOB_FOUND', 'NOT_RECEIVED', 'LEFT_AMBIGUOUS']), evidence: z.string(),
  }).optional(),
  manualImport: z.object({
    importedBy: z.string(), importedAt: z.string(), providerReference: z.string().nullable(), note: z.string(),
    generatedAt: z.string().optional(), providerModelShown: z.string().optional(),
  }).optional(),
  clipPath: z.string().optional(),
  clipSha256: sha256Hex.optional(),
  clipProbe: z.object({
    durationSec: finite, fps: finite, frameCount: z.number().int(), widthPx: z.number().int(), heightPx: z.number().int(),
  }).optional(),
  providerResultPath: z.string().optional(),
  lastFramePath: z.string().optional(),
  providerIntegrity: z.object({
    status: z.enum(['VERIFIED', 'UNKNOWN']),
    reasons: z.array(z.string()),
    resultSha256: sha256Hex.optional(),
    lastFrameSha256: sha256Hex.optional(),
  }).optional(),
  accepted: z.boolean(),
});
export type AttemptRecord = z.infer<typeof AttemptRecord>;
