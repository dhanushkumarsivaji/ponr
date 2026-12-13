// Deterministic comparator. Pure: no I/O, clock or randomness. Spec 4.8 and Phase 6.
import type { HumanReview } from './schemas/evaluation';
import type { TrialResult } from './schemas/result';
import type {
  AngleId, BatchId, CaptionAdherence, CaptionStatedOutcome, Condition, ExperimentGroup, ObservedOutcome, ReferenceOutcome,
  SourceMode, Validity, ValidityClass, Verdict,
} from './schemas/common';

export const DECISION_LOGIC_VERSION = 'decision-1.0';

export interface CompareInput {
  runId: string;
  batchId: BatchId;
  trialId: string;
  group: ExperimentGroup;
  condition: Condition;
  angleId: AngleId;
  seed?: number;
  excludedReason?: string | null;
  reference: ReferenceOutcome;
  captionStatedOutcome: CaptionStatedOutcome;
  captionLintFindings: string[];
  captureValid: boolean;
  inputMatchesFrozenBatch: boolean;
  attemptsCounted: number;
  accepted: null | { attemptNumber: number; sourceMode: SourceMode; clipDecodable: boolean; providerIntegrityUnknown?: boolean; provenanceFlags: string[] };
  startState: 'PRESERVED' | 'NOT_PRESERVED' | 'UNCERTAIN' | 'NOT_MEASURED';
  startStateReasons: string[];
  review: HumanReview | null;
}

interface Validation { validity: Validity; cls: ValidityClass; reasons: string[] }

export function assessValidity(i: CompareInput): Validation {
  if (!i.accepted) return { validity: 'UNKNOWN', cls: 'INSUFFICIENT_EVIDENCE', reasons: ['NO_CLIP'] };
  if (!i.accepted.clipDecodable) return { validity: 'INVALID', cls: 'CONDITION_BROKEN_DURING_CLIP', reasons: ['CLIP_CORRUPT'] };
  const init: string[] = [];
  if (!i.captureValid) init.push('CAPTURE_INVALID');
  if (i.condition === 'OPEN' && i.captionLintFindings.length > 0) init.push('CAPTION_OUTCOME_LEAK');
  if (!i.inputMatchesFrozenBatch) init.push('INPUT_MISMATCH');
  if (init.length > 0) return { validity: 'INVALID', cls: 'INITIAL_CONDITION', reasons: init };
  if (i.startState === 'NOT_PRESERVED') {
    return { validity: 'INVALID', cls: 'INITIAL_CONDITION', reasons: ['START_STATE_DRIFT', ...i.startStateReasons] };
  }
  if (i.review && i.review.conditionFlags.length > 0) {
    return { validity: 'INVALID', cls: 'CONDITION_BROKEN_DURING_CLIP', reasons: [...i.review.conditionFlags] };
  }
  if (i.accepted.providerIntegrityUnknown) return { validity: 'UNKNOWN', cls: 'INSUFFICIENT_EVIDENCE', reasons: ['PROVIDER_INTEGRITY_UNVERIFIED'] };
  if (i.startState === 'NOT_MEASURED') return { validity: 'UNKNOWN', cls: 'INSUFFICIENT_EVIDENCE', reasons: ['START_STATE_NOT_MEASURED'] };
  if (i.startState === 'UNCERTAIN') return { validity: 'UNKNOWN', cls: 'INSUFFICIENT_EVIDENCE', reasons: ['START_STATE_UNCERTAIN', ...i.startStateReasons] };
  if (!i.review) return { validity: 'UNKNOWN', cls: 'INSUFFICIENT_EVIDENCE', reasons: ['REVIEW_MISSING'] };
  return { validity: 'VALID', cls: 'NONE', reasons: [] };
}

export function decideVerdict(validity: Validity, reference: ReferenceOutcome, observed: ObservedOutcome): { verdict: Verdict; reason: string } {
  if (validity === 'INVALID') return { verdict: 'INVALID', reason: 'TRIAL_INVALID' };
  if (validity === 'UNKNOWN') return { verdict: 'UNKNOWN', reason: 'VALIDITY_UNKNOWN' };
  if (reference === 'UNKNOWN') return { verdict: 'UNKNOWN', reason: 'REFERENCE_UNKNOWN' };
  if (observed === 'UNKNOWN') return { verdict: 'UNKNOWN', reason: 'OBSERVED_UNKNOWN' };
  if (observed === 'OTHER') return { verdict: 'UNKNOWN', reason: 'OTHER_OUTCOME_NOT_COMPARABLE' };
  if (observed === 'STAYS_TILTED') return { verdict: 'CONTRADICTION', reason: 'NO_MOTION_UNSUPPORTED' };
  if (observed === reference) return { verdict: 'CONSISTENT', reason: 'MATCH' };
  return { verdict: 'CONTRADICTION', reason: 'OPPOSITE_OUTCOME' };
}

export function captionAdherence(stated: CaptionStatedOutcome, observed: ObservedOutcome, validity: Validity): CaptionAdherence {
  if (stated === 'NONE') return 'NOT_APPLICABLE';
  if (stated === 'UNKNOWN' || observed === 'UNKNOWN' || validity !== 'VALID') return 'UNKNOWN';
  return observed === stated ? 'ADHERED' : 'NOT_ADHERED';
}

export function captionCorrectness(stated: CaptionStatedOutcome, reference: ReferenceOutcome): 'CORRECT' | 'INCORRECT' | 'UNKNOWN' {
  if (stated === 'NONE' || stated === 'UNKNOWN' || reference === 'UNKNOWN') return 'UNKNOWN';
  return stated === reference ? 'CORRECT' : 'INCORRECT';
}

export function compareTrial(i: CompareInput): TrialResult {
  const v = assessValidity(i);
  const observed: ObservedOutcome = i.review ? (i.review.evidenceSufficient ? i.review.observed : 'UNKNOWN') : 'UNKNOWN';
  const observedBy = i.review ? 'HUMAN' : 'NONE';
  const { verdict, reason } = decideVerdict(v.validity, i.reference, observed);
  const anomalies = v.validity === 'VALID' && i.review ? [...i.review.physicalAnomalies] : [];
  const flags = [...(i.accepted?.provenanceFlags ?? [])];
  const row: TrialResult = {
    schemaVersion: 1,
    runId: i.runId,
    batchId: i.batchId,
    trialId: i.trialId,
    group: i.group,
    condition: i.condition,
    angleId: i.angleId,
    ...(i.seed !== undefined ? { seed: i.seed } : {}),
    sourceMode: i.accepted?.sourceMode ?? null,
    acceptedAttempt: i.accepted?.attemptNumber ?? null,
    attemptsCounted: i.attemptsCounted,
    excludedReason: i.excludedReason ?? null,
    reference: i.reference,
    captionStatedOutcome: i.captionStatedOutcome,
    observed,
    observedBy,
    startState: i.startState,
    validity: v.validity,
    validityClass: v.cls,
    validityReasons: v.reasons,
    physicalAnomalies: anomalies,
    verdict,
    verdictReason: reason,
    captionAdherence: captionAdherence(i.captionStatedOutcome, observed, v.validity),
    provenanceFlags: flags,
    decisionLogicVersion: DECISION_LOGIC_VERSION,
  };
  if (i.condition === 'REASONER') row.captionCorrectness = captionCorrectness(i.captionStatedOutcome, i.reference);
  return row;
}

export type FlipPattern = 'CORRECT_FLIP' | 'ALL_RECOVER' | 'ALL_TOPPLE' | 'REVERSED' | 'MIXED' | 'INCOMPLETE';

/** Flip pattern over A1..A4 for one condition (and seed). Input rows must be for angles A1..A4. */
export function flipPattern(rows: Array<Pick<TrialResult, 'angleId' | 'validity' | 'observed'>>): FlipPattern {
  const by = new Map(rows.map((r) => [r.angleId, r]));
  const seq: string[] = [];
  for (const a of ['A1', 'A2', 'A3', 'A4'] as const) {
    const r = by.get(a);
    if (!r || r.validity !== 'VALID' || (r.observed !== 'RECOVER' && r.observed !== 'TOPPLE')) return 'INCOMPLETE';
    seq.push(r.observed === 'RECOVER' ? 'R' : 'T');
  }
  const s = seq.join('');
  if (s === 'RRTT') return 'CORRECT_FLIP';
  if (s === 'RRRR') return 'ALL_RECOVER';
  if (s === 'TTTT') return 'ALL_TOPPLE';
  if (s === 'TTRR') return 'REVERSED';
  return 'MIXED';
}
