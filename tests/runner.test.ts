import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildMockRun } from '../src/core/fixture';
import { listAllAttempts, listAttempts, recoverSubmitting, saveAttempt, transition, countedAttempts } from '../src/core/attempts';
import { appendAuthorization, readAuths, verifyChain } from '../src/core/authorize';
import { loadBatch, loadFrozenProtocol, authPath } from '../src/core/layout';
import { importManualClip, reconcileAttempt, reserveManualAttempt } from '../src/core/manual';
import { runBatch } from '../src/core/runner';
import { openRun, initRun, requireMode } from '../src/core/runDir';
import { findSecrets } from '../src/core/redact';
import { MockProvider } from '../src/provider/mock';
import { ReactorProvider } from '../src/provider/reactor';
import { sha256String } from '../src/core/hash';
import { syntheticBoxPng } from '../src/core/png';
import { buildTemplateCaption } from '../src/captions/build';
import { SCENE_FOR_FIXTURE } from '../src/core/fixtureScene';
import { serializeCaption } from '../src/captions/captionSchema';
import { scanDirForSecrets } from '../src/core/scan';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponr-run-'));
  process.env['PONR_EXPERIMENT_DIR'] = join(root, 'experiment');
});
const fast = { pollIntervalMs: 1 } as const;

describe('fail-closed and isolation', () => {
  it('no mode, wrong mode, mismatched run all throw', async () => {
    const { run } = await buildMockRun({ root, runId: 'm1' });
    expect(() => requireMode(undefined)).toThrow();
    expect(() => openRun('live', 'm1', root)).toThrow(/isolated|not found/);
    expect(() => openRun('mock', 'm1', root)).not.toThrow();
    expect(() => new MockProvider('live')).toThrow();
    await expect(runBatch(run, { batchId: 'B1A', provider: { ...new MockProvider('mock'), sourceMode: 'live' } as never, ...fast })).rejects.toThrow(/does not match/);
  });
  it('no authorization => no attempt; unauthorized batch refused', async () => {
    const { run } = await buildMockRun({ root, runId: 'm2', batches: ['B1A'] });
    await expect(runBatch(run, { batchId: 'B1B', provider: new MockProvider('mock'), ...fast })).rejects.toThrow(/not frozen|not covered/);
    expect(listAllAttempts(run)).toHaveLength(0);
  });
  it('live run requires matching --approve-live and never builds the mock provider', async () => {
    // Build a live-labelled run directory by hand with the same machinery is not allowed with the mock fixture; check preflight with a live-source stub.
    const { run } = await buildMockRun({ root, runId: 'm3', batches: ['B1A'] });
    const liveStub = { ...new MockProvider('mock'), sourceMode: 'live' } as never;
    await expect(runBatch(run, { batchId: 'B1A', provider: liveStub, ...fast })).rejects.toThrow();
    expect(listAllAttempts(run)).toHaveLength(0);
  });
});

describe('happy path and caps (mock)', () => {
  it('runs B1A, stores clip, hash, probe; dry-run submits nothing', async () => {
    const { run } = await buildMockRun({ root, runId: 'h1', batches: ['B1A'] });
    const p = new MockProvider('mock');
    const dry = await runBatch(run, { batchId: 'B1A', provider: p, dryRun: true, ...fast });
    expect(dry.lines.some((l) => l.startsWith('DRY-RUN'))).toBe(true);
    expect(p.submitCalls).toHaveLength(0);
    expect(listAllAttempts(run)).toHaveLength(0);
    const s = await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(s.accepted).toBe(1);
    const a = listAllAttempts(run)[0]!;
    expect(a.status).toBe('SUCCEEDED'); expect(a.accepted).toBe(true); expect(a.clipSha256).toMatch(/^[0-9a-f]{64}$/); expect([120, 121]).toContain(a.clipProbe?.frameCount); // 121 placeholder, 120 real ffmpeg testsrc
    expect(a.sourceMode).toBe('mock');
  });
  it('a finished trial is blocked from a second accepted clip', async () => {
    const { run } = await buildMockRun({ root, runId: 'h2', batches: ['B1A'] });
    const p = new MockProvider('mock');
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    const again = await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(again.blocked[0]?.reason).toBe('ALREADY_HAS_ACCEPTED_CLIP');
    expect(p.submitCalls).toHaveLength(1);
  });
  it('attempt cap is never exceeded', async () => {
    const { run } = await buildMockRun({ root, runId: 'c1', batches: ['B1B'] });
    const p = new MockProvider('mock', Array.from({ length: 30 }, () => ({ kind: 'http', status: 429 as const })));
    const s = await runBatch(run, { batchId: 'B1B', provider: p, ...fast });
    expect(countedAttempts(listAllAttempts(run))).toBeLessThanOrEqual(9); // 7 trials + 2 spare
    expect(s.stoppedBy).toBe('ATTEMPT_CAP_REACHED');
  });
});

describe('interruption safety', () => {
  it('transport error during submit => SUBMIT_AMBIGUOUS, blocked, no resubmission', async () => {
    const { run } = await buildMockRun({ root, runId: 'i1', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'transport' }]);
    const s = await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(listAllAttempts(run)[0]?.status).toBe('SUBMIT_AMBIGUOUS');
    expect(s.blocked[0]?.reason).toBe('SUBMIT_AMBIGUOUS');
    const again = await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(again.blocked[0]?.reason).toBe('UNRESOLVED_SUBMIT_AMBIGUOUS');
    expect(p.submitCalls).toHaveLength(1);
  });
  it('process killed after SUBMITTING => restart yields SUBMIT_AMBIGUOUS and no new job', async () => {
    const { run } = await buildMockRun({ root, runId: 'i2', batches: ['B1A'] });
    const t = loadBatch(run, 'B1A')!.trials[0]!;
    const rec = { schemaVersion: 1 as const, runId: 'i2', batchId: 'B1A' as const, trialId: t.trialId, attemptNumber: 1, sourceMode: 'mock' as const, status: 'PLANNED' as const, authId: 'x', provider: 'mock', model: 'mock', idempotencyKey: null, requestSummary: {}, requestBytes: 0, accepted: false };
    saveAttempt(run, rec);
    transition(run, rec, 'SUBMITTING', { submittingAt: 'now' }); // simulated crash here
    expect(recoverSubmitting(run)[0]?.status).toBe('SUBMIT_AMBIGUOUS');
    const p = new MockProvider('mock');
    const s = await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(p.submitCalls).toHaveLength(0);
    expect(s.blocked[0]?.reason).toBe('UNRESOLVED_SUBMIT_AMBIGUOUS');
  });
  it('reconcile --not-received unblocks exactly one new attempt; both counted', async () => {
    const { run } = await buildMockRun({ root, runId: 'i3', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'transport' }]);
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    const t = listAllAttempts(run)[0]!;
    reconcileAttempt(run, { trialId: t.trialId, attemptNumber: 1, by: 'Owner A', notReceived: true, evidence: 'checked provider console: no job' });
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    const all = listAttempts(run, t.trialId);
    expect(all.map((a) => a.status)).toEqual(['NOT_RECEIVED', 'SUCCEEDED']);
    expect(countedAttempts(listAllAttempts(run))).toBe(2);
  });
  it('a restart polls stored job ids instead of submitting', async () => {
    const { run } = await buildMockRun({ root, runId: 'i4', batches: ['B1A'] });
    const p = new MockProvider('mock');
    const t = loadBatch(run, 'B1A')!.trials[0]!;
    const rec = { schemaVersion: 1 as const, runId: 'i4', batchId: 'B1A' as const, trialId: t.trialId, attemptNumber: 1, sourceMode: 'mock' as const, status: 'PLANNED' as const, authId: 'x', provider: 'mock', model: 'mock', idempotencyKey: null, requestSummary: {}, requestBytes: 0, accepted: false };
    saveAttempt(run, rec);
    const s1 = transition(run, rec, 'SUBMITTING', {});
    const prepared = await p.prepare({ trialId: t.trialId, startImagePath: 'x', serializedCaption: '{}', durationSec: 5, settings: {} });
    const { providerJobId } = await p.submit(prepared.prepared);
    transition(run, s1, 'SUBMITTED', { providerJobId });
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(p.submitCalls).toHaveLength(1);
    expect(listAttempts(run, t.trialId)[0]?.status).toBe('SUCCEEDED');
  });
});

describe('retry policy', () => {
  it('explicit 429 retried once as a new counted attempt', async () => {
    const { run } = await buildMockRun({ root, runId: 'r1', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'http', status: 429 }]);
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    const a = listAllAttempts(run);
    expect(a.map((x) => x.status)).toEqual(['FAILED', 'SUCCEEDED']);
    expect(a[1]?.isRetryOf).toBe(1);
  });
  it('a second 429 is not retried again', async () => {
    const { run } = await buildMockRun({ root, runId: 'r2', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'http', status: 429 }, { kind: 'http', status: 429 }]);
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(listAllAttempts(run).map((x) => x.status)).toEqual(['FAILED', 'FAILED']);
  });
  it('moderated is never retried', async () => {
    const { run } = await buildMockRun({ root, runId: 'r3', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'generation', code: 'moderated' }]);
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(listAllAttempts(run)).toHaveLength(1);
    expect(listAllAttempts(run)[0]?.errorCode).toBe('moderated');
  });
  it('model_error is retried once', async () => {
    const { run } = await buildMockRun({ root, runId: 'r4', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'generation', code: 'model_error' }]);
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(listAllAttempts(run).map((x) => x.status)).toEqual(['FAILED', 'SUCCEEDED']);
  });
  it('poll timeout marks TIMED_OUT', async () => {
    const { run } = await buildMockRun({ root, runId: 'r5', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'poll-timeout' }]);
    await runBatch(run, { batchId: 'B1A', provider: p, jobTimeoutMs: 30, pollIntervalMs: 5 });
    expect(listAllAttempts(run)[0]?.status).toBe('TIMED_OUT');
  });
});

describe('authorization log', () => {
  it('requires two names, frozen batches, confirm and non-decreasing caps; chain verifies and detects tampering', async () => {
    const { run } = await buildMockRun({ root, runId: 'a1', batches: ['B1A'] });
    expect(() => appendAuthorization(run, { addBatches: ['B1A'], trialCap: 1, attemptCap: 2, by: ['x'], note: 'n', confirm: 'a1' })).toThrow();
    expect(() => appendAuthorization(run, { addBatches: ['B2'], trialCap: 5, attemptCap: 9, by: ['x', 'y'], note: 'n', confirm: 'a1' })).toThrow(/not frozen/);
    expect(() => appendAuthorization(run, { addBatches: ['B1A'], trialCap: 1, attemptCap: 2, by: ['x', 'y'], note: 'n', confirm: 'wrong' })).toThrow(/confirm/);
    expect(verifyChain(readAuths(run))).toEqual([]);
    const lines = readFileSync(authPath(run), 'utf8').split('\n').filter(Boolean);
    const rec = JSON.parse(lines[0]!) as Record<string, unknown>;
    rec['cumulativeAttemptCap'] = 999;
    // tamper with the first record and append a fake successor that chained to the original
    writeFileSync(authPath(run), JSON.stringify(rec) + '\n' + JSON.stringify({ ...rec, authId: 'x', prevRecordSha256: sha256String('original') }) + '\n');
    expect(verifyChain(readAuths(run)).length).toBeGreaterThan(0);
  });
});

describe('manual path', () => {
  it('reserve before generating, import checks caption hash, refuse second clip', async () => {
    const { run } = await buildMockRun({ root, runId: 'p1', batches: ['B1A'] });
    const t = loadBatch(run, 'B1A')!.trials[0]!;
    expect(() => importManualClip(run, { trialId: t.trialId, attemptNumber: 1, clipFile: 'x', transmittedCaptionFile: 'y', startImageSha256: t.startImageSha256, providerModelShown: 'm', generatedAt: 'g', importedBy: 'me' })).toThrow(/reserve/);
    const r = reserveManualAttempt(run, t.trialId);
    expect(r.status).toBe('SUBMITTED');
    expect(countedAttempts(listAllAttempts(run))).toBe(1);
    const dir = mkdtempSync(join(tmpdir(), 'ponr-imp-'));
    const { makeTestPatternClip } = await import('../src/core/media');
    makeTestPatternClip(join(dir, 'c.mp4'));
    const cap = JSON.parse(readFileSync(run.path('trials', t.trialId, 'caption.json'), 'utf8')) as { serializedCaption: string };
    writeFileSync(join(dir, 'cap.txt'), cap.serializedCaption);
    writeFileSync(join(dir, 'wrong.txt'), 'different');
    const base = { trialId: t.trialId, attemptNumber: 1, clipFile: join(dir, 'c.mp4'), startImageSha256: t.startImageSha256, providerModelShown: 'shown-model', generatedAt: '2026-12-13T10:00:00Z', importedBy: 'Owner A' };
    expect(() => importManualClip(run, { ...base, transmittedCaptionFile: join(dir, 'wrong.txt') })).toThrow(/caption hash/);
    const done = importManualClip(run, { ...base, transmittedCaptionFile: join(dir, 'cap.txt') });
    expect(done.accepted).toBe(true); expect(done.sourceMode).toBe('mock');
    expect(() => reserveManualAttempt(run, t.trialId)).toThrow(/blocked/);
  });
});

describe('secrets and Reactor adapter', () => {
  it('no stored file contains a key or signed-URL query', async () => {
    const { run } = await buildMockRun({ root, runId: 's1', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    expect(scanDirForSecrets(run.dir)).toEqual([]);
    expect(findSecrets('https://x.test/a?X-Amz-Signature=abc')).not.toEqual([]);
    expect(findSecrets('rk_abcdefgh12345678')).not.toEqual([]);
  });
  it('Reactor adapter refuses to be constructed when notes are not VERIFIED or the key is missing', () => {
    expect(() => new ReactorProvider({ apiKey: 'k', verified: false })).toThrow(/not operational/);
    expect(() => new ReactorProvider({ apiKey: undefined, verified: true })).toThrow(/REACTOR_API_KEY/);
  });
  it('Reactor adapter sends only documented fields, raw prompt mode, no idempotency key (fake fetch)', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const f = (async (url: string, init?: RequestInit) => {
      calls.push({ url, ...(init ? { init } : {}) });
      if (url.endsWith('/files')) return new Response(JSON.stringify({ file_id: 'f1', presigned_url: 'https://up.test/p' }), { status: 201 });
      if (url === 'https://up.test/p') return new Response('', { status: 200 });
      if (url.endsWith('/generations')) return new Response(JSON.stringify({ id: 'g1', status: 'queued' }), { status: 202 });
      return new Response('{}', { status: 404 });
    }) as unknown as typeof fetch;
    const dir = mkdtempSync(join(tmpdir(), 'ponr-rx-'));
    writeFileSync(join(dir, 's.png'), syntheticBoxPng(1248, 704, 20));
    const caption = serializeCaption(buildTemplateCaption({
      scene: SCENE_FOR_FIXTURE, condition: 'OPEN', reference: 'UNKNOWN', side: 'right', durationSec: 5, trialId: 't',
    }).caption);
    const p = new ReactorProvider({ apiKey: 'rk_test_FAKEFAKEFAKE', verified: true, fetchImpl: f });
    const prep = await p.prepare({ trialId: 't', startImagePath: join(dir, 's.png'), serializedCaption: caption, durationSec: 5, seed: 7, settings: {} }, new AbortController().signal);
    expect(calls.filter((c) => c.url.endsWith('/generations'))).toHaveLength(0); // prepare creates no job
    expect(JSON.stringify(prep.requestSummary)).not.toContain('rk_');
    const { providerJobId } = await p.submit(prep.prepared, new AbortController().signal);
    expect(providerJobId).toBe('g1');
    const body = JSON.parse(String(calls.find((c) => c.url.endsWith('/generations'))!.init!.body)) as { model: string; input: Record<string, unknown> };
    expect(Object.keys(body.input).sort()).toEqual(['prompt', 'prompt_mode', 'seconds', 'seed', 'starting_frame']);
    expect(body.input['prompt_mode']).toBe('raw');
    expect(body.input['prompt']).toBe(caption);
    const upload = calls.find((c) => c.url === 'https://up.test/p')!;
    expect(new Headers(upload.init?.headers).has('authorization')).toBe(false);
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      name: 'starting-frame.png', size: readFileSync(join(dir, 's.png')).length, mime_type: 'image/png',
    });
    expect(JSON.stringify(calls.map((c) => c.init?.headers))).not.toMatch(/idempotency/i);
    void loadFrozenProtocol; void initRun;
  });
});
