import { join } from 'node:path';
import { ensureDir, writeJsonAtomic } from '../core/fsio';
import { makeTestPatternClip } from '../core/media';
import { ProviderError, TransportError, type GenerationInput, type PollStatus, type PreparedRequest, type WorldModelProvider } from './types';

export type MockFailure =
  | { kind: 'http'; status: 429 | 503 }       // explicit failure at submit
  | { kind: 'generation'; code: 'model_error' | 'moderated' | 'interrupted' | 'timed_out' | 'no_result' | 'step_failed' }
  | { kind: 'poll-timeout' }                    // stays running forever
  | { kind: 'transport' };                      // thrown during submit; request "may" have been received

/** Deterministic mock provider. Constructable only for mock runs. */
export class MockProvider implements WorldModelProvider {
  readonly name = 'mock';
  readonly model = 'mock-fastpan2';
  readonly sourceMode = 'mock' as const;
  readonly submitCalls: string[] = [];
  private jobs = new Map<string, { failure?: MockFailure; polls: number }>();
  private n = 0;

  constructor(runMode: string, private readonly failures: Array<MockFailure | null> = []) {
    if (runMode !== 'mock') throw new Error('MockProvider may only be constructed for a mock run');
  }

  async prepare(input: GenerationInput): Promise<PreparedRequest> {
    return { prepared: input, requestSummary: { trialId: input.trialId, seconds: input.durationSec, captionBytes: Buffer.byteLength(input.serializedCaption), seed: input.seed ?? null }, requestBytes: Buffer.byteLength(input.serializedCaption) };
  }

  async submit(prepared: unknown): Promise<{ providerJobId: string }> {
    const input = prepared as GenerationInput;
    this.submitCalls.push(input.trialId);
    const f = this.failures.shift() ?? undefined;
    if (f?.kind === 'http') throw new ProviderError(`mock HTTP ${f.status}`, `http_${f.status}`, f.status, true);
    if (f?.kind === 'transport') throw new TransportError('mock transport error during submit');
    const id = `mock-job-${++this.n}`;
    this.jobs.set(id, { ...(f ? { failure: f } : {}), polls: 0 });
    return { providerJobId: id };
  }

  async poll(id: string): Promise<{ status: PollStatus; errorCode?: string; errorMessage?: string }> {
    const j = this.jobs.get(id);
    if (!j) return { status: 'failed', errorCode: 'unknown_job', errorMessage: 'mock: unknown job' };
    if (j.failure?.kind === 'poll-timeout') return { status: 'running' };
    if (j.failure?.kind === 'generation') return { status: 'failed', errorCode: j.failure.code, errorMessage: `mock ${j.failure.code}` };
    j.polls += 1;
    return { status: j.polls < 2 ? 'running' : 'succeeded' };
  }

  async download(id: string, destDir: string): Promise<{ clipPath: string; providerResultPath?: string }> {
    ensureDir(destDir);
    const clipPath = join(destDir, 'clip.mp4');
    makeTestPatternClip(clipPath, 5, 24);
    const providerResultPath = join(destDir, 'provider_result.json');
    writeJsonAtomic(providerResultPath, { mock: true, jobId: id, note: 'synthetic mock result, not FastPAN2 output' });
    return { clipPath, providerResultPath };
  }

  async cancel(): Promise<'CANCELLED'> {
    return 'CANCELLED';
  }
}
