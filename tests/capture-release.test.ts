import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureAdd, captureCheck, computeOracle, measureCapture } from '../src/core/captureOps';
import { FIXTURE_BOX, writeFixtureExperimentFiles } from '../src/core/fixture';
import { readJson, writeJsonAtomic } from '../src/core/fsio';
import { captureProtocolVersion, loadCapture, protocolDraftPath, protocolPath } from '../src/core/layout';
import { expectedFreeMotionDeg, thresholdDeg } from '../src/core/physics';
import { freezeProtocol, initProtocol } from '../src/core/protocolOps';
import { initRun, type Run } from '../src/core/runDir';
import { CaptureInput, type ReleaseReview } from '../src/core/schemas/capture';
import { ProviderFacts } from '../src/core/schemas/protocol';

let root: string;
const angle = 'A4';
const threshold = thresholdDeg(FIXTURE_BOX.widthCm, FIXTURE_BOX.heightCm);
const start = threshold + 15;
const expectedAfter = start + expectedFreeMotionDeg(FIXTURE_BOX, 15, 0.1);
const cleanRelease: ReleaseReview = {
  support: 'MULTIPLE_FINGERTIPS',
  contactCleared: 'SUPPORTED',
  noPushOrTwist: 'SUPPORTED',
  note: 'Fixture shows all support clear with no added motion.',
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponr-release-'));
  vi.stubEnv('PONR_EXPERIMENT_DIR', join(root, 'experiment'));
  writeFixtureExperimentFiles();
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

const inputPath = (run: Run) => run.path('captures', angle, 'capture.input.json');
const capturePath = (run: Run) => run.path('captures', angle, 'capture.json');

function recordAngle(run: Run, role: 'before' | 'start' | 'after', directDeg: number) {
  measureCapture(run, angle, role, { directDeg, direction: 'right', measuredBy: 'fixture' });
}

function prepareCapture(version: 1 | 2, review: Partial<ReleaseReview> = {}) {
  const run = initRun('mock', 'release-test', root);
  const draft = initProtocol(run, { deltaDeg: 5, durationSec: 5 });
  if (version === 2) writeJsonAtomic(protocolDraftPath(run), { ...draft, captureProtocolVersion: 2 });
  captureAdd(run, { angleId: angle, fps: 60, startFrame: 120, synthetic: { tiltDeg: start } });
  const input = readJson(inputPath(run), CaptureInput);
  if (version === 2) {
    expect(input.releaseReview?.contactCleared).toBe('UNKNOWN');
    input.releaseReview = { ...cleanRelease, ...review };
  }
  input.realObservedOutcome = 'TOPPLE';
  input.realOutcomeLabeledBy = 'fixture';
  input.surfaceLevelDeg = 0;
  input.assumptions = input.assumptions.map((assumption) => ({
    ...assumption,
    status: 'SUPPORTED',
    note: 'Fixture evidence for this assumption.',
  }));
  writeJsonAtomic(inputPath(run), input);
  recordAngle(run, 'before', start);
  recordAngle(run, 'start', start);
  recordAngle(run, 'after', expectedAfter);
  return run;
}

describe('physical capture protocol v2', () => {
  it.each(['SINGLE_FINGERTIP', 'MULTIPLE_FINGERTIPS'] as const)('accepts a clean release with %s support', (support) => {
    const run = prepareCapture(2, { support });
    const capture = captureCheck(run, angle);
    expect(capture.captureValid).toBe(true);
    expect(capture.releaseReview?.support).toBe(support);
    expect(computeOracle(run).entries[0]?.reference).toBe('TOPPLE');
  });

  it.each([
    [{ contactCleared: 'VIOLATED' }, 'CONTACT_NOT_CLEARED'],
    [{ noPushOrTwist: 'VIOLATED' }, 'PUSH_OR_TWIST_OBSERVED'],
    [{ contactCleared: 'UNKNOWN' }, 'RELEASE_REVIEW_UNCERTAIN'],
    [{ noPushOrTwist: 'UNKNOWN' }, 'RELEASE_REVIEW_UNCERTAIN'],
    [{ note: '' }, 'RELEASE_REVIEW_UNCERTAIN'],
  ] satisfies Array<[Partial<ReleaseReview>, string]>)('rejects unresolved or violated release review %j', (review, reason) => {
    const run = prepareCapture(2, review);
    expect(captureCheck(run, angle).captureInvalidReasons).toContain(reason);
    expect(computeOracle(run).entries[0]?.reference).toBe('UNKNOWN');
  });

  it('rejects resolved pivot displacement despite an otherwise clean release', () => {
    const run = prepareCapture(2);
    const input = readJson(inputPath(run), CaptureInput);
    const pivot = input.assumptions.find((assumption) => assumption.id === 'PIVOT_FIXED_NO_SLIDE')!;
    pivot.status = 'VIOLATED';
    pivot.note = 'Fixture displacement is resolved above click uncertainty.';
    writeJsonAtomic(inputPath(run), input);
    expect(captureCheck(run, angle).captureInvalidReasons).toContain('FIXED_PIVOT_NOT_SUPPORTED');
    expect(computeOracle(run).entries[0]?.reference).toBe('UNKNOWN');
  });

  it('preserves the numerical stillness and free-motion limits', () => {
    const run = prepareCapture(2);
    recordAngle(run, 'before', start - 5);
    recordAngle(run, 'after', expectedAfter + 8);
    expect(captureCheck(run, angle).captureInvalidReasons).toEqual(['STILLNESS_FAILED', 'FREE_MOTION_FAILED']);
    expect(() => captureCheck(run, angle, 10)).toThrow('3-degree free-motion tolerance');
    recordAngle(run, 'before', start);
    recordAngle(run, 'after', expectedAfter + 4);
    expect(captureCheck(run, angle).captureInvalidReasons).toEqual(['FREE_MOTION_UNCERTAIN']);
    expect(computeOracle(run).entries[0]?.reference).toBe('UNKNOWN');
  });

  it('persists the amended version when a new live protocol is frozen', () => {
    const run = initRun('live', 'release-v2', root);
    writeJsonAtomic(join(root, 'experiment', 'box.json'), { ...FIXTURE_BOX, massNote: 'test empty box', measurementMethod: 'test ruler' });
    const provider = ProviderFacts.parse({
      name: 'test-provider', model: 'test', path: 'MANUAL', frame0IsConditioningImage: 'UNKNOWN',
      aspectRatioPreserved: 'UNKNOWN', rewritesCaption: false, finalCaptionVisible: false,
      seedSupported: false, idempotencyKeySupported: false, jobLookupSupported: false,
    });
    expect(initProtocol(run, { deltaDeg: 5, durationSec: 5, providerFactsOverride: provider }).captureProtocolVersion).toBe(2);
    expect(freezeProtocol(run, ['Owner 1', 'Owner 2']).protocol.captureProtocolVersion).toBe(2);
    expect(captureProtocolVersion(run)).toBe(2);
  });

  it('reads legacy capture records and refuses a v2 review in a frozen v1 run', () => {
    const run = prepareCapture(1);
    const frozen = freezeProtocol(run, ['Owner 1', 'Owner 2']);
    expect(frozen.protocol.captureProtocolVersion).toBeUndefined();
    expect(captureCheck(run, angle).captureValid).toBe(true);
    expect(loadCapture(run, angle)?.releaseReview).toBeUndefined();
    expect(computeOracle(run).entries[0]?.reference).toBe('TOPPLE');
    const originalProtocol = readFileSync(protocolPath(run), 'utf8');
    const originalCapture = readFileSync(capturePath(run), 'utf8');
    const input = readJson(inputPath(run), CaptureInput);
    writeJsonAtomic(inputPath(run), { ...input, releaseReview: cleanRelease });
    expect(() => captureCheck(run, angle)).toThrow('requires a new v2 protocol run');
    expect(() => freezeProtocol(run, ['Owner 1', 'Owner 2'])).toThrow('already frozen');
    expect(readFileSync(protocolPath(run), 'utf8')).toBe(originalProtocol);
    expect(readFileSync(capturePath(run), 'utf8')).toBe(originalCapture);
  });
});
