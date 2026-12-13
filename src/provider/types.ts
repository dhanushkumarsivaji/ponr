export interface GenerationInput {
  trialId: string;
  startImagePath: string;
  startImageSha256?: string;
  serializedCaption: string;
  durationSec: number;
  seed?: number;
  settings: Record<string, string | number | boolean>;
  idempotencyKey?: string;
}

export interface PreparedRequest {
  prepared: unknown;
  requestSummary: Record<string, unknown>;
  requestBytes: number;
}

export type PollStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export class ProviderError extends Error {
  constructor(message: string, readonly code: string, readonly httpStatus?: number, readonly explicit = true) {
    super(message);
  }
}

/** Transport failure during submit: the request may or may not have reached the provider. */
export class TransportError extends Error {}

export interface WorldModelProvider {
  readonly name: string;
  readonly model: string;
  readonly sourceMode: 'live' | 'mock';
  /** Uploads and request building; creates NO generation job. */
  prepare(input: GenerationInput, signal: AbortSignal): Promise<PreparedRequest>;
  /** The only job-creating call. The runner writes SUBMITTING before it. */
  submit(prepared: unknown, signal: AbortSignal): Promise<{ providerJobId: string }>;
  poll(providerJobId: string, signal: AbortSignal): Promise<{ status: PollStatus; retryAfterSec?: number; errorCode?: string; errorMessage?: string }>;
  download(providerJobId: string, destDir: string, signal: AbortSignal): Promise<{ clipPath: string; providerResultPath?: string; lastFramePath?: string }>;
  lookup?(hint: { idempotencyKey?: string; submittedAfter: string }): Promise<string | null>;
  cancel(providerJobId: string): Promise<'CANCELLED' | 'NOT_SUPPORTED' | 'UNKNOWN'>;
}
