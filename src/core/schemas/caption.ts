import { z } from 'zod';
import { CaptionStatedOutcome, Condition, finite, sha256Hex } from './common';

export const CaptionRecord = z.object({
  schemaVersion: z.literal(1),
  trialId: z.string(),
  condition: Condition,
  authoredBy: z.enum(['TEMPLATE', 'LLM_REASONER', 'MANUAL']),
  inputPrompt: z.string().nullable(),
  reasonerModel: z.string().optional(),
  reasonerPolicySha256: sha256Hex.optional(),
  reasonerCalls: z.number().int().optional(),
  structuredCaption: z.unknown(),
  serializedCaption: z.string(),
  serializedSha256: sha256Hex,
  serializedBytes: z.number().int(),
  statedOutcome: CaptionStatedOutcome,
  statedOutcomeSource: z.enum(['BY_CONSTRUCTION', 'HUMAN_READ', 'UNSET']),
  lintFindings: z.array(z.string()),
  transmittedCaption: z.string().nullable(),
  providerFinalCaption: z.string().nullable(),
  provenanceFlags: z.array(z.string()),
});
export type CaptionRecord = z.infer<typeof CaptionRecord>;

export const LlmBudget = z.object({
  schemaVersion: z.literal(1),
  maxUsd: finite.refine((v) => v >= 0),
  setBy: z.string(),
  setAt: z.string(),
  models: z.record(z.string(), z.object({
    inputUsdPerMTok: finite.nullable(),
    outputUsdPerMTok: finite.nullable(),
    pricingSource: z.string(),
    pricingReadAt: z.string(),
  })),
  assumedMaxUsdPerCall: z.object({ reasoner: finite.nullable(), judge: finite.nullable() }),
  maxCalls: z.object({ reasoner: z.number().int(), judge: z.number().int() }),
});
export type LlmBudget = z.infer<typeof LlmBudget>;

export const LlmCallRecord = z.object({
  at: z.string(),
  mode: z.enum(['live', 'mock']),
  purpose: z.enum(['REASONER', 'REASONER_CORRECTION', 'JUDGE', 'JUDGE_REFORMAT']),
  model: z.string(),
  requestSha256: sha256Hex,
  imageCount: z.number().int(),
  usage: z.object({ inputTokens: z.number(), outputTokens: z.number() }).optional(),
  costUsd: finite,
  costBasis: z.enum(['COMPUTED_FROM_USAGE', 'ASSUMED_MAX']),
  ok: z.boolean(),
});
export type LlmCallRecord = z.infer<typeof LlmCallRecord>;
