// Reactor FastPAN2 HTTP clip adapter.
// SOURCE OF EVERY CONSTANT: docs/PROVIDER_NOTES.md section "Reported by fetch agent" (secondhand summary of
// https://docs.reactor.inc/preview/fast-pan2-8q4x2m/{overview,schema,tutorial,prompt-guide} and
// https://docs.reactor.inc/generations/api-reference, read 2026-12-12). NOT confirmed by a smoke test.
// The adapter therefore refuses live use unless the caller passes `verified: true`, which the CLI only does
// when PROVIDER_NOTES.md says `status: VERIFIED`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ensureDir, writeJsonAtomic } from '../core/fsio';
import { redactDeep } from '../core/redact';
import { ProviderError, TransportError, type GenerationInput, type PollStatus, type PreparedRequest, type WorldModelProvider } from './types';

export const REACTOR_BASE_URL = 'https://api.reactor.inc'; // notes: "base URL: https://api.reactor.inc"
export const REACTOR_MODEL = 'reactor/fast-pan2'; // notes: "model: reactor/fast-pan2"
export const MAX_BODY_BYTES = 16 * 1024; // notes: shared API reference says 16 KiB (schema page says 64 KiB: conflict, use the smaller)
export const MAX_FILE_BYTES = 50 * 1024 * 1024; // notes: default upload limit 50 MiB

export interface ReactorOptions {
  apiKey: string | undefined;
  /** true only when docs/PROVIDER_NOTES.md status is VERIFIED */
  verified: boolean;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  model?: string;
}

interface Prepared { body: string; fileId: string; }

export class ReactorProvider implements WorldModelProvider {
  readonly name = 'reactor';
  readonly model: string;
  readonly sourceMode = 'live' as const;
  private readonly f: typeof fetch;
  private readonly base: string;

  constructor(private readonly o: ReactorOptions) {
    if (!o.verified) throw new Error('Reactor adapter is not operational: docs/PROVIDER_NOTES.md is not VERIFIED (no smoke test has been done). Use import-clip (live-manual) or verify the notes first.');
    if (!o.apiKey) throw new Error('REACTOR_API_KEY is not set');
    this.f = o.fetchImpl ?? fetch;
    this.base = o.baseUrl ?? REACTOR_BASE_URL;
    this.model = o.model ?? REACTOR_MODEL;
  }

  private headers(json = true): Record<string, string> {
    return { Authorization: `Bearer ${this.o.apiKey}`, ...(json ? { 'Content-Type': 'application/json' } : {}) };
  }

  /** Uploads the starting frame and builds the request. Creates NO generation job. */
  async prepare(input: GenerationInput, signal: AbortSignal): Promise<PreparedRequest> {
    const bytes = readFileSync(input.startImagePath);
    if (bytes.length > MAX_FILE_BYTES) throw new Error('start image exceeds the 50 MiB upload limit');
    const reg = await this.f(`${this.base}/files`, { method: 'POST', headers: this.headers(), signal, body: JSON.stringify({ name: 'start.png', size: bytes.length, mime_type: 'image/png' }) });
    if (!reg.ok) throw new ProviderError(`file registration failed: HTTP ${reg.status}`, 'file_register_failed', reg.status);
    const r = (await reg.json()) as { file_id?: string; presigned_url?: string };
    if (!r.file_id || !r.presigned_url) throw new ProviderError('file registration response lacks file_id/presigned_url', 'file_register_bad_response');
    // PUT to the presigned URL with no API key and the declared Content-Type (notes). The URL is never stored.
    const put = await this.f(r.presigned_url, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, signal, body: new Uint8Array(bytes) });
    if (!put.ok) throw new ProviderError(`upload failed: HTTP ${put.status}`, 'upload_failed', put.status);
    const secondsOk = Number.isInteger(input.durationSec) && input.durationSec >= 5 && input.durationSec <= 20;
    if (!secondsOk) throw new Error('seconds must be a whole number from 5 to 20 (notes)');
    const inputObj: Record<string, unknown> = {
      prompt: input.serializedCaption, // notes: field `prompt`, up to 1536 tokens (token budget NOT verified locally)
      seconds: input.durationSec,
      starting_frame: r.file_id,
      prompt_mode: 'raw', // notes: "raw" sends the caption unchanged; default "rewrite" would alter it
    };
    if (input.seed !== undefined) inputObj['seed'] = input.seed;
    const body = JSON.stringify({ model: this.model, input: inputObj });
    const size = Buffer.byteLength(body);
    if (size > MAX_BODY_BYTES) throw new Error(`request body ${size} bytes exceeds ${MAX_BODY_BYTES}; refusing to send`);
    return {
      prepared: { body, fileId: r.file_id } satisfies Prepared,
      requestSummary: redactDeep({ model: this.model, seconds: input.durationSec, seed: input.seed ?? null, promptMode: 'raw', captionBytes: Buffer.byteLength(input.serializedCaption), startingFrameFileId: r.file_id }),
      requestBytes: size,
    };
  }

  /** The only job-creating call. No idempotency key is documented, so none is sent. */
  async submit(prepared: unknown, signal: AbortSignal): Promise<{ providerJobId: string }> {
    const p = prepared as Prepared;
    let res: Response;
    try {
      res = await this.f(`${this.base}/generations`, { method: 'POST', headers: this.headers(), signal, body: p.body });
    } catch (e) {
      throw new TransportError(e instanceof Error ? e.message : String(e)); // may or may not have been received
    }
    if (res.status === 202 || res.status === 200 || res.status === 201) {
      const j = (await res.json().catch(() => ({}))) as { id?: string };
      if (!j.id) throw new TransportError('create response had no id; the job may exist');
      return { providerJobId: j.id };
    }
    if (res.status >= 500 && res.status !== 503) throw new TransportError(`HTTP ${res.status} on create; outcome unknown`);
    throw new ProviderError(`create failed: HTTP ${res.status}`, `http_${res.status}`, res.status, true);
  }

  async poll(id: string, signal: AbortSignal): Promise<{ status: PollStatus; retryAfterSec?: number; errorCode?: string; errorMessage?: string }> {
    const res = await this.f(`${this.base}/generations/${encodeURIComponent(id)}`, { headers: this.headers(false), signal });
    const ra = Number(res.headers.get('Retry-After'));
    if (res.status === 429) return { status: 'running', retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : 10 };
    if (!res.ok) throw new ProviderError(`poll failed: HTTP ${res.status}`, `poll_http_${res.status}`, res.status, false);
    const j = (await res.json()) as { status?: PollStatus; error?: { code?: string; message?: string } };
    const status = j.status;
    if (status !== 'queued' && status !== 'running' && status !== 'succeeded' && status !== 'failed') throw new ProviderError('unknown status value', 'bad_status');
    return { status, ...(Number.isFinite(ra) && ra > 0 ? { retryAfterSec: ra } : {}), ...(j.error?.code ? { errorCode: j.error.code } : {}), ...(j.error?.message ? { errorMessage: j.error.message } : {}) };
  }

  /** Output files per notes: output.mp4, last_frame.png, result.json. Signed URLs are used once and never stored. */
  async download(id: string, destDir: string, signal: AbortSignal): Promise<{ clipPath: string; providerResultPath?: string }> {
    const res = await this.f(`${this.base}/generations/${encodeURIComponent(id)}`, { headers: this.headers(false), signal });
    if (!res.ok) throw new ProviderError(`fetch result failed: HTTP ${res.status}`, 'result_http', res.status, false);
    const j = (await res.json()) as { files?: Array<{ name: string; url: string }> };
    const files = j.files ?? [];
    const mp4 = files.find((x) => x.name === 'output.mp4');
    if (!mp4) throw new ProviderError('result lacks output.mp4', 'no_output_mp4');
    ensureDir(destDir);
    const clipPath = join(destDir, 'clip.mp4');
    const dl = await this.f(mp4.url, { signal });
    if (!dl.ok) throw new ProviderError(`clip download failed: HTTP ${dl.status}`, 'clip_download', dl.status, false);
    writeFileSync(clipPath, new Uint8Array(await dl.arrayBuffer()));
    let providerResultPath: string | undefined;
    const rj = files.find((x) => x.name === 'result.json');
    if (rj) {
      const rr = await this.f(rj.url, { signal });
      if (rr.ok) {
        providerResultPath = join(destDir, 'provider_result.json');
        writeJsonAtomic(providerResultPath, redactDeep(await rr.json()));
      }
    }
    return { clipPath, ...(providerResultPath ? { providerResultPath } : {}) };
  }

  /** DELETE /sessions/{id} using the generation id (notes). */
  async cancel(id: string): Promise<'CANCELLED' | 'NOT_SUPPORTED' | 'UNKNOWN'> {
    try {
      const res = await this.f(`${this.base}/sessions/${encodeURIComponent(id)}`, { method: 'DELETE', headers: this.headers(), body: JSON.stringify({ reason: 'ponr timeout' }) });
      return res.status === 200 ? 'CANCELLED' : 'UNKNOWN';
    } catch {
      return 'UNKNOWN';
    }
  }
}
