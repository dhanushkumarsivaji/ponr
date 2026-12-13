// FastPAN2 Generations REST adapter. Live use requires the existing human smoke-test gate.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CaptionSchema, serializeCaption, validateCaption } from '../captions/captionSchema';
import { lintText } from '../captions/lint';
import { ensureDir, writeFileAtomic, writeJsonAtomic } from '../core/fsio';
import { sha256Bytes, sha256String } from '../core/hash';
import { probeStill } from '../core/media';
import { redactString } from '../core/redact';
import { ProviderError, TransportError, type GenerationInput, type PollStatus, type PreparedRequest, type WorldModelProvider } from './types';

export const REACTOR_BASE_URL = 'https://api.reactor.inc';
export const REACTOR_MODEL = 'reactor/fast-pan2';
export const MAX_BODY_BYTES = 64 * 1024;
export const MAX_FILE_BYTES = 64 * 1024 * 1024;

export interface ReactorOptions {
  apiKey: string | undefined;
  verified: boolean;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  model?: string;
}

const safeId = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,256}$/.test(value);

function retryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
  return Number.isFinite(seconds) ? Math.max(0, seconds) : undefined;
}

function imageFormat(bytes: Uint8Array): { extension: string; mime: string } | undefined {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { extension: 'png', mime: 'image/png' };
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return { extension: 'jpg', mime: 'image/jpeg' };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { extension: 'webp', mime: 'image/webp' };
  return undefined;
}

function signedUrl(value: unknown): string {
  try {
    if (typeof value === 'string') {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return value;
    }
  } catch { /* Avoid including the URL in the error. */ }
  throw new ProviderError('Invalid signed HTTPS URL', 'bad_signed_url');
}

async function limitedBytes(response: Response, max: number): Promise<Buffer> {
  if (Number(response.headers.get('content-length')) > max) {
    await response.body?.cancel();
    throw new ProviderError('Output exceeds the local evidence size limit', 'output_size_limit');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new ProviderError('Output has no body', 'empty_output');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        throw new ProviderError('Output exceeds the local evidence size limit', 'output_size_limit');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, size);
}

type RemoteFile = { name?: unknown; url?: unknown };
type Generation = { id?: unknown; status?: unknown; error?: { code?: unknown }; files?: RemoteFile[] };

export class ReactorProvider implements WorldModelProvider {
  readonly name = 'reactor';
  readonly model: string;
  readonly sourceMode = 'live' as const;
  private readonly f: typeof fetch;
  private readonly base: string;

  constructor(private readonly o: ReactorOptions) {
    if (!o.verified) throw new Error('Reactor adapter is not operational: complete the human smoke test and verify docs/PROVIDER_NOTES.md first.');
    if (!o.apiKey) throw new Error('REACTOR_API_KEY is not set');
    this.f = o.fetchImpl ?? fetch;
    this.base = o.baseUrl ?? REACTOR_BASE_URL;
    this.model = o.model ?? REACTOR_MODEL;
  }

  private headers(json = true): Record<string, string> {
    return { Authorization: `Bearer ${this.o.apiKey}`, ...(json ? { 'Content-Type': 'application/json' } : {}) };
  }

  private request(path: string, signal: AbortSignal, body?: string): Promise<Response> {
    return this.f(`${this.base}/${path}`, {
      method: body === undefined ? 'GET' : 'POST', headers: this.headers(body !== undefined),
      redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
      ...(body === undefined ? {} : { body }),
    });
  }

  async prepare(input: GenerationInput, signal: AbortSignal): Promise<PreparedRequest> {
    const { durationSec, serializedCaption, seed } = input;
    if (!Number.isInteger(durationSec) || durationSec < 5 || durationSec > 20) throw new Error('Clip duration must be a whole number from 5 to 20 seconds');
    if (seed === undefined || !Number.isSafeInteger(seed) || seed < 0) throw new Error('FastPAN2 requires a non-negative integer seed from the frozen design');
    let value: unknown;
    try { value = JSON.parse(serializedCaption); } catch { throw new Error('The frozen caption must be a JSON object serialized once'); }
    const problems = validateCaption(value, durationSec);
    if (problems.length) throw new Error(`Invalid structured caption: ${problems.join('; ')}`);
    const caption = CaptionSchema.parse(value);
    if (serializeCaption(caption) !== serializedCaption) throw new Error('The frozen caption must use canonical compact JSON and key order');
    if (lintText(caption.init_frame_visual_description).length > 0 || /\b(?:will|going to|about to)\b/i.test(caption.init_frame_visual_description)) throw new Error('Initial frame description must describe the still image without outcome cues');
    const unregisteredSubject = caption.events.some((event) => event.contained_actions.some(({ action }) =>
      [...action.matchAll(/<\|Subject\d+\|>/g)].some(([id]) => !caption.subjects_lifecycle.some((subject) => subject.subject_id === id))));
    if (unregisteredSubject) throw new Error('Caption action refers to an unregistered subject');
    if (caption.events.some((event) => event.camera_motion.some((entry) => entry.camera_motion.length !== 1 || entry.camera_motion[0] !== 'static'))) {
      throw new Error('PONR requires a static camera throughout the clip');
    }

    const makeBody = (fileId: string): string => JSON.stringify({
      model: this.model, input: { prompt: serializedCaption, prompt_mode: 'raw', starting_frame: fileId, seconds: durationSec, seed },
    });
    if (Buffer.byteLength(makeBody('')) > MAX_BODY_BYTES) throw new Error('FastPAN2 request exceeds 64 KiB');
    const { size } = statSync(input.startImagePath);
    if (size < 1 || size > MAX_FILE_BYTES) throw new Error('Starting still must be greater than zero and at most 64 MiB');
    const bytes = readFileSync(input.startImagePath);
    const format = imageFormat(bytes);
    if (!format || bytes.length !== size) throw new Error('Expected a stable PNG, JPEG or WebP starting still');
    const dimensions = probeStill(input.startImagePath);
    if (dimensions.widthPx * 704 !== dimensions.heightPx * 1248) {
      throw new Error('Use a measured starting still with the 1248×704 aspect ratio so Reactor will not crop the box, pivot or table');
    }
    const imageSha = sha256Bytes(bytes);
    if (input.startImageSha256 && input.startImageSha256 !== imageSha) throw new Error('Starting still differs from the frozen image');
    const reg = await this.request('files', signal, JSON.stringify({ name: `starting-frame.${format.extension}`, size: bytes.length, mime_type: format.mime }));
    if (!reg.ok) throw new ProviderError(`File registration returned HTTP ${reg.status}`, 'file_register_failed', reg.status);
    const file = (await reg.json().catch(() => null)) as { file_id?: unknown; presigned_url?: unknown } | null;
    if (!safeId(file?.file_id) || file.file_id === this.o.apiKey) throw new ProviderError('File registration response lacks a valid file ID', 'file_register_bad_response');
    const body = makeBody(file.file_id);
    const requestBytes = Buffer.byteLength(body);
    if (requestBytes > MAX_BODY_BYTES) throw new Error('FastPAN2 request exceeds 64 KiB');
    const put = await this.f(signedUrl(file.presigned_url), {
      method: 'PUT', headers: { 'Content-Type': format.mime }, redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]), body: new Uint8Array(bytes),
    }).catch(() => { throw new ProviderError('Signed starting image upload failed', 'upload_transport'); });
    if (!put.ok) throw new ProviderError(`Upload returned HTTP ${put.status}`, 'upload_failed', put.status);
    return { prepared: body, requestBytes, requestSummary: {
      model: this.model, seconds: durationSec, seed, promptMode: 'raw',
      captionBytes: Buffer.byteLength(serializedCaption), captionSha256: sha256String(serializedCaption),
      tokenBudget: 'UNVERIFIED_SERVER_ENFORCED', modelTokenLimit: 1536,
      startingFrameFileId: file.file_id, originalImageSha256: imageSha, submittedImageSha256: imageSha,
      imageTransform: 'none', ...dimensions,
    } };
  }

  async submit(prepared: unknown, signal: AbortSignal): Promise<{ providerJobId: string }> {
    let response: Response;
    try { response = await this.request('generations', signal, String(prepared)); }
    catch { throw new TransportError('Generation submission response was lost'); }
    if (response.status === 202) {
      const job = await response.json().catch(() => null) as Generation | null;
      if (safeId(job?.id) && job.id !== this.o.apiKey) return { providerJobId: job.id };
      throw new TransportError('Generation response lacked a valid ID');
    }
    if (response.status >= 500 || response.status === 408 || response.ok) {
      throw new TransportError(`Unexpected HTTP ${response.status} during submission; remote state unknown`);
    }
    throw new ProviderError(`Generation request rejected with HTTP ${response.status}`, `http_${response.status}`, response.status);
  }

  async poll(id: string, signal: AbortSignal): Promise<{ status: PollStatus; retryAfterSec?: number; errorCode?: string }> {
    const response = await this.request(`generations/${encodeURIComponent(id)}`, signal).catch(() => null);
    if (!response) return { status: 'running', retryAfterSec: 5 };
    const delay = retryAfter(response.headers.get('Retry-After'));
    if (response.status === 429 || response.status === 408 || response.status >= 500) return { status: 'running', retryAfterSec: Math.max(5, delay ?? 5) };
    if (!response.ok) throw new ProviderError(`Polling returned HTTP ${response.status}; the stored generation ID can be resumed`, 'poll_http', response.status, false);
    const job = await response.json().catch(() => null) as Generation | null;
    const status = job?.status;
    if (status !== 'queued' && status !== 'running' && status !== 'succeeded' && status !== 'failed') throw new ProviderError('Unrecognized generation state; resume the stored ID', 'bad_status', undefined, false);
    const code = job?.error?.code;
    return { status, retryAfterSec: Math.max(5, delay ?? 5), ...(status === 'failed' && safeId(code) && code !== this.o.apiKey ? { errorCode: code } : {}) };
  }

  private async outputFiles(id: string, signal: AbortSignal): Promise<RemoteFile[]> {
    const response = await this.request(`generations/${encodeURIComponent(id)}`, signal)
      .catch(() => { throw new ProviderError('Could not refresh output URLs; resume the stored generation ID', 'result_transport'); });
    if (!response.ok) throw new ProviderError(`Output lookup returned HTTP ${response.status}`, 'result_http', response.status);
    const job = await response.json().catch(() => null) as Generation | null;
    if (job?.status !== 'succeeded' || !Array.isArray(job.files)) throw new ProviderError('Generation has no successful output listing', 'bad_output_listing');
    return job.files;
  }

  async download(id: string, destDir: string, signal: AbortSignal) {
    let files = await this.outputFiles(id, signal);
    const read = async (name: string, max: number): Promise<Buffer | null> => {
      for (let refresh = 0; refresh < 2; refresh++) {
        const matches = files.filter((file) => file?.name === name);
        if (matches.length !== 1) return null;
        const response = await this.f(signedUrl(matches[0]?.url), {
          redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
        }).catch(() => { throw new ProviderError('Signed output download failed; resume the stored generation ID', 'download_transport'); });
        if (response.ok) return limitedBytes(response, max);
        if (refresh === 0 && [401, 403, 404, 410].includes(response.status)) {
          files = await this.outputFiles(id, signal);
          continue;
        }
        if (name !== 'output.mp4' && [404, 410].includes(response.status)) return null;
        throw new ProviderError(`Signed output returned HTTP ${response.status}`, 'download_http', response.status);
      }
      return null;
    };
    const video = await read('output.mp4', 256 * 1024 * 1024);
    if (!video || video.length < 12 || video.toString('ascii', 4, 8) !== 'ftyp') throw new ProviderError('Missing or invalid output.mp4; preserve and inspect the stored generation ID', 'bad_output_mp4');
    ensureDir(destDir);
    const clipPath = join(destDir, 'clip.mp4');
    writeFileAtomic(clipPath, video);
    const last = await read('last_frame.png', MAX_FILE_BYTES);
    const lastFramePath = last && imageFormat(last)?.extension === 'png' ? join(destDir, 'last_frame.png') : undefined;
    if (lastFramePath && last) writeFileAtomic(lastFramePath, last);
    const raw = await read('result.json', 1024 * 1024);
    const clip = readClipMessage(raw);
    const safeText = (value: unknown): string | null => typeof value === 'string'
      ? redactString(value.replaceAll(this.o.apiKey!, '[REDACTED]').replace(/https?:\/\/[^\s"'<>]+\?[^\s"'<>]+/gi, '[REDACTED:URL_QUERY]'))
      : null;
    const textHash = (value: unknown): string | null => typeof value === 'string' ? sha256String(value.trim()) : null;
    const providerResultPath = join(destDir, 'provider_result.json');
    writeJsonAtomic(providerResultPath, {
      schemaVersion: 1, rawResultSha256: raw ? sha256Bytes(raw) : null,
      prompt: safeText(clip?.prompt), caption: safeText(clip?.caption),
      promptSha256: textHash(clip?.prompt), captionSha256: textHash(clip?.caption),
      seconds: typeof clip?.seconds === 'number' ? clip.seconds : null,
      seed: typeof clip?.seed === 'number' ? clip.seed : null,
      frames: typeof clip?.frames === 'number' ? clip.frames : null,
      prompt_mode: safeText(clip?.prompt_mode), rewrite_status: safeText(clip?.rewrite_status),
      rewrite_reason: safeText(clip?.rewrite_reason), noRewriteReason: clip?.rewrite_reason === null,
    });
    return { clipPath, providerResultPath, ...(lastFramePath ? { lastFramePath } : {}) };
  }

  async cancel(): Promise<'NOT_SUPPORTED'> { return 'NOT_SUPPORTED'; }
}

function readClipMessage(raw: Buffer | null): Record<string, unknown> | undefined {
  if (!raw) return undefined;
  try {
    const result = JSON.parse(raw.toString('utf8')) as { messages?: Array<{ type?: string; data?: { clip?: Record<string, unknown> } }> };
    if (!Array.isArray(result?.messages)) return undefined;
    const clips = result.messages.filter((message) => message?.type === 'clip_generated');
    return clips.length === 1 ? clips[0]?.data?.clip : undefined;
  } catch { return undefined; }
}
