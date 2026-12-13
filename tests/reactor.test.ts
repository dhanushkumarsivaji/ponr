import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ReactorProvider } from '../src/provider/reactor';
import { TransportError } from '../src/provider/types';
import { verifyReactorEvidence } from '../src/core/reactorEvidence';
import { sha256String } from '../src/core/hash';
import type { AttemptRecord } from '../src/core/schemas/attempt';
import { assessValidity, type CompareInput } from '../src/core/compare';
import { syntheticBoxPng } from '../src/core/png';

const baseUrl = 'https://api.reactor.test';
const signal = new AbortController().signal;
const apiKey = 'rk_test_DO_NOT_STORE';
const json = (value: unknown, status = 200, headers?: HeadersInit): Response => Response.json(value, { status, ...(headers ? { headers } : {}) });
const provider = (fetchImpl: (url: string, init?: RequestInit) => Promise<Response>): ReactorProvider =>
  new ReactorProvider({ baseUrl, verified: true, apiKey, fetchImpl: fetchImpl as typeof fetch });

describe('FastPAN2 REST integration', () => {
  it('treats create timeouts and server errors as ambiguous', async () => {
    for (const reply of [async () => { throw new Error('network timeout'); }, async () => json({}, 503), async () => json({}, 202)]) {
      let requests = 0;
      const adapter = provider(async () => { requests++; return reply(); });
      await expect(adapter.submit('{}', signal)).rejects.toBeInstanceOf(TransportError);
      expect(requests).toBe(1);
    }
  });

  it('holds the same generation id across transient polling errors and honours Retry-After', async () => {
    const replies = [
      () => { throw new Error('socket closed'); },
      () => json({}, 503, { 'Retry-After': '9' }),
      () => json({ status: 'queued' }, 200, { 'Retry-After': '7' }),
      () => json({ status: 'failed', error: { code: 'model_error' } }),
    ];
    const adapter = provider(async (url, init) => {
      expect(url).toBe(`${baseUrl}/generations/saved-id`);
      expect(init?.method).toBe('GET');
      return replies.shift()!();
    });
    await expect(adapter.poll('saved-id', signal)).resolves.toMatchObject({ status: 'running', retryAfterSec: 5 });
    await expect(adapter.poll('saved-id', signal)).resolves.toMatchObject({ status: 'running', retryAfterSec: 9 });
    await expect(adapter.poll('saved-id', signal)).resolves.toMatchObject({ status: 'queued', retryAfterSec: 7 });
    await expect(adapter.poll('saved-id', signal)).resolves.toMatchObject({ status: 'failed', errorCode: 'model_error' });
  });

  it('refreshes an expired output URL and stores only safe evidence without credentials', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ponr-reactor-test-'));
    const prompt = '{"video_style":"Static scene"}';
    let lookups = 0;
    const adapter = provider(async (url, init) => {
      if (url.startsWith(baseUrl)) {
        expect(url).toBe(`${baseUrl}/generations/saved-id`);
        expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${apiKey}`);
        expect(init?.method).toBe('GET');
        lookups++;
        return json({ status: 'succeeded', files: [
          { name: 'output.mp4', url: `https://signed.test/${lookups === 1 ? 'expired' : 'fresh'}.mp4?temporary=1` },
          { name: 'last_frame.png', url: 'https://signed.test/last.png?temporary=1' },
          { name: 'result.json', url: 'https://signed.test/result.json?temporary=1' },
          { name: '../ignore', url: 'https://signed.test/ignored' },
        ] });
      }
      expect(new Headers(init?.headers).has('authorization')).toBe(false);
      if (url.includes('/expired.mp4')) return new Response(null, { status: 403 });
      if (url.includes('/fresh.mp4')) return new Response('0000ftyp0000');
      if (url.includes('/last.png')) return new Response(new Uint8Array(syntheticBoxPng(1248, 704, 20)));
      if (url.includes('/result.json')) return json({
        ignored: `https://signed.test/private?temporary=secret ${apiKey}`,
        messages: [{ type: 'clip_generated', data: { clip: {
          prompt: ` ${prompt}\n`, caption: prompt, seconds: 5, seed: 42, frames: 121, prompt_mode: 'raw', rewrite_status: 'raw', rewrite_reason: null,
        } } }],
      });
      throw new Error('unexpected output route');
    });
    try {
      const result = await adapter.download('saved-id', dir, signal);
      const evidenceJson = readFileSync(result.providerResultPath!, 'utf8');
      expect(lookups).toBe(2);
      expect(evidenceJson).not.toMatch(/temporary=|rk_test/);
      expect(JSON.parse(evidenceJson)).toMatchObject({ captionSha256: sha256String(prompt), promptSha256: sha256String(prompt), frames: 121 });
      const attempt = { requestSummary: { captionSha256: sha256String(prompt), seconds: 5, seed: 43 } } as unknown as AttemptRecord;
      const checked = verifyReactorEvidence(attempt, result);
      expect(checked.status).toBe('UNKNOWN');
      expect(checked.reasons).toContain('GENERATION_PARAMETERS_UNVERIFIED');
      expect(checked.reasons).not.toContain('CAPTION_OR_PROMPT_UNVERIFIED');
      expect(checked.lastFrameSha256).toMatch(/^[a-f0-9]{64}$/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('withholds a decisive verdict when the provider evidence is unverified', () => {
    const inputs = {
      accepted: { providerIntegrityUnknown: true, clipDecodable: true }, captureValid: true, inputMatchesFrozenBatch: true,
      condition: 'GROUNDED', startState: 'PRESERVED', review: { conditionFlags: [] },
    } as unknown as CompareInput;
    expect(assessValidity(inputs)).toMatchObject({ validity: 'UNKNOWN', reasons: ['PROVIDER_INTEGRITY_UNVERIFIED'] });
  });
});
