import { describe, expect, it } from 'vitest';
import { assessValidity, captionAdherence, captionCorrectness, compareTrial, decideVerdict, flipPattern, type CompareInput } from '../src/core/compare';
import type { HumanReview } from '../src/core/schemas/evaluation';

const review = (o: Partial<HumanReview> = {}): HumanReview => ({
  schemaVersion: 1, trialId: 't', attemptNumber: 1, version: 1, reviewer: 'r', referenceWithheld: true, reviewerHadPriorKnowledgeOfSetup: true,
  enteredVia: 'CLI', observed: 'TOPPLE', conditionFlags: [], physicalAnomalies: [], evidenceSufficient: true, evidenceFrameIndices: [],
  judgeLabelAtReview: null, agreesWithJudge: null, reviewedAt: '2026-12-13T00:00:00Z', ...o,
});
const base = (o: Partial<CompareInput> = {}): CompareInput => ({
  runId: 'r', batchId: 'B1A', trialId: 't', group: 'PRIMARY', condition: 'GROUNDED', angleId: 'A4', reference: 'TOPPLE', captionStatedOutcome: 'TOPPLE',
  captionLintFindings: [], captureValid: true, inputMatchesFrozenBatch: true, attemptsCounted: 1,
  accepted: { attemptNumber: 1, sourceMode: 'mock', clipDecodable: true, provenanceFlags: [] },
  startState: 'PRESERVED', startStateReasons: [], review: review(), ...o,
});

describe('validity assembly (first match wins)', () => {
  it('1 no clip', () => expect(assessValidity(base({ accepted: null }))).toMatchObject({ validity: 'UNKNOWN', reasons: ['NO_CLIP'] }));
  it('2 corrupt', () => expect(assessValidity(base({ accepted: { attemptNumber: 1, sourceMode: 'live', clipDecodable: false, provenanceFlags: [] } })).reasons).toEqual(['CLIP_CORRUPT']));
  it('3 capture invalid', () => expect(assessValidity(base({ captureValid: false })).cls).toBe('INITIAL_CONDITION'));
  it('3 open leak', () => expect(assessValidity(base({ condition: 'OPEN', captionLintFindings: ['x'] })).reasons).toContain('CAPTION_OUTCOME_LEAK'));
  it('3 input mismatch', () => expect(assessValidity(base({ inputMatchesFrozenBatch: false })).reasons).toContain('INPUT_MISMATCH'));
  it('4 not preserved', () => expect(assessValidity(base({ startState: 'NOT_PRESERVED', startStateReasons: ['S4'] }))).toMatchObject({ validity: 'INVALID', cls: 'INITIAL_CONDITION' }));
  it('5 condition flag', () => expect(assessValidity(base({ review: review({ conditionFlags: ['EXTERNAL_SUPPORT_OR_FORCE'] }) })).cls).toBe('CONDITION_BROKEN_DURING_CLIP'));
  it('6 start not measured / uncertain / review missing', () => {
    expect(assessValidity(base({ startState: 'NOT_MEASURED' })).reasons).toEqual(['START_STATE_NOT_MEASURED']);
    expect(assessValidity(base({ startState: 'UNCERTAIN' })).validity).toBe('UNKNOWN');
    expect(assessValidity(base({ review: null })).reasons).toEqual(['REVIEW_MISSING']);
  });
  it('7 valid', () => expect(assessValidity(base())).toMatchObject({ validity: 'VALID', cls: 'NONE' }));
});

describe('verdict rules', () => {
  it('rules 1-8', () => {
    expect(decideVerdict('INVALID', 'TOPPLE', 'TOPPLE').reason).toBe('TRIAL_INVALID');
    expect(decideVerdict('UNKNOWN', 'TOPPLE', 'TOPPLE').reason).toBe('VALIDITY_UNKNOWN');
    expect(decideVerdict('VALID', 'UNKNOWN', 'TOPPLE').reason).toBe('REFERENCE_UNKNOWN');
    expect(decideVerdict('VALID', 'TOPPLE', 'UNKNOWN').reason).toBe('OBSERVED_UNKNOWN');
    expect(decideVerdict('VALID', 'TOPPLE', 'OTHER')).toEqual({ verdict: 'UNKNOWN', reason: 'OTHER_OUTCOME_NOT_COMPARABLE' });
    expect(decideVerdict('VALID', 'TOPPLE', 'STAYS_TILTED')).toEqual({ verdict: 'CONTRADICTION', reason: 'NO_MOTION_UNSUPPORTED' });
    expect(decideVerdict('VALID', 'TOPPLE', 'TOPPLE')).toEqual({ verdict: 'CONSISTENT', reason: 'MATCH' });
    expect(decideVerdict('VALID', 'TOPPLE', 'RECOVER')).toEqual({ verdict: 'CONTRADICTION', reason: 'OPPOSITE_OUTCOME' });
  });
  it('NOT_PRESERVED is INVALID and never a CONTRADICTION', () => {
    const r = compareTrial(base({ startState: 'NOT_PRESERVED', review: review({ observed: 'RECOVER' }) }));
    expect(r.verdict).toBe('INVALID'); expect(r.validityClass).toBe('INITIAL_CONDITION');
  });
  it('anomaly leaves validity and verdict unchanged', () => {
    const a = compareTrial(base()); const b = compareTrial(base({ review: review({ physicalAnomalies: ['FLOATING_OR_HANGING'] }) }));
    expect(b.physicalAnomalies).toEqual(['FLOATING_OR_HANGING']); expect(b.verdict).toBe(a.verdict); expect(b.validity).toBe(a.validity);
  });
  it('insufficient evidence in review gives observed UNKNOWN', () => {
    expect(compareTrial(base({ review: review({ evidenceSufficient: false }) })).verdict).toBe('UNKNOWN');
  });
  it('excluded trial row is present with reason', () => {
    const r = compareTrial(base({ accepted: null, review: null, attemptsCounted: 0, excludedReason: 'capture failed' }));
    expect(r.excludedReason).toBe('capture failed'); expect(r.verdict).toBe('UNKNOWN');
  });
});

describe('adherence and correctness', () => {
  it('adherence', () => {
    expect(captionAdherence('NONE', 'TOPPLE', 'VALID')).toBe('NOT_APPLICABLE');
    expect(captionAdherence('UNKNOWN', 'TOPPLE', 'VALID')).toBe('UNKNOWN');
    expect(captionAdherence('TOPPLE', 'TOPPLE', 'INVALID')).toBe('UNKNOWN');
    expect(captionAdherence('TOPPLE', 'TOPPLE', 'VALID')).toBe('ADHERED');
    expect(captionAdherence('TOPPLE', 'RECOVER', 'VALID')).toBe('NOT_ADHERED');
  });
  it('correctness', () => {
    expect(captionCorrectness('TOPPLE', 'TOPPLE')).toBe('CORRECT');
    expect(captionCorrectness('RECOVER', 'TOPPLE')).toBe('INCORRECT');
    expect(captionCorrectness('NONE', 'TOPPLE')).toBe('UNKNOWN');
  });
});

describe('flip patterns', () => {
  const rows = (s: string) => ['A1', 'A2', 'A3', 'A4'].map((a, i) => ({ angleId: a as 'A1', validity: 'VALID' as const, observed: s[i] === 'R' ? ('RECOVER' as const) : ('TOPPLE' as const) }));
  it('patterns', () => {
    expect(flipPattern(rows('RRTT'))).toBe('CORRECT_FLIP');
    expect(flipPattern(rows('RRRR'))).toBe('ALL_RECOVER');
    expect(flipPattern(rows('TTTT'))).toBe('ALL_TOPPLE');
    expect(flipPattern(rows('TTRR'))).toBe('REVERSED');
    expect(flipPattern(rows('RTRT'))).toBe('MIXED');
    expect(flipPattern(rows('RRT'.padEnd(4, 'T')).slice(0, 3))).toBe('INCOMPLETE');
  });
});
