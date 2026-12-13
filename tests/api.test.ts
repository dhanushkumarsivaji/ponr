import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiHandler } from '../src/server/api';
import { buildMockRun } from '../src/core/fixture';
import { writeLedger } from '../src/core/ledger';
import { runBatch } from '../src/core/runner';
import { loadBatch } from '../src/core/layout';
import { framesCommand } from '../src/eval/frames';
import { MockProvider } from '../src/provider/mock';
import { Overview, ReviewQueue, TrialDetail } from '../src/web/lib/api';
import { TrialResult } from '../src/core/schemas/result';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponr-api-'));
  process.env['PONR_EXPERIMENT_DIR'] = join(root, 'experiment');
  process.env['PONR_ARTIFACTS'] = root;
});

async function call(method: string, url: string, requestHeaders: Record<string, string> = {}): Promise<{ status: number; body: string; type: string }> {
  const chunks: Buffer[] = [];
  const headers: Record<string, string> = {};
  const res = Object.assign(new Readable({ read() { /* sink */ } }), {
    statusCode: 200,
    setHeader: (k: string, v: string) => { headers[k.toLowerCase()] = v; },
    end: (d?: Buffer | string) => { if (d) chunks.push(Buffer.from(d)); },
    write: (d: Buffer | string) => { chunks.push(Buffer.from(d)); return true; },
    on: () => res, once: () => res, emit: () => true,
  });
  let passed = false;
  apiHandler({ method, url, headers: requestHeaders } as never, res as never, () => { passed = true; });
  await new Promise((r) => setTimeout(r, 20));
  return { status: passed ? -1 : res.statusCode, body: Buffer.concat(chunks).toString('utf8'), type: headers['content-type'] ?? '' };
}

describe('read-only dashboard API', () => {
  it('serves schema-valid overview, ledger and trial data; refuses writes, wrong mode and traversal', async () => {
    const { run } = await buildMockRun({ root, runId: 'api1', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), pollIntervalMs: 1 });
    writeLedger(run);
    const ov = await call('GET', '/api/mock/api1/overview');
    expect(ov.status).toBe(200);
    expect(() => Overview.parse(JSON.parse(ov.body))).not.toThrow();
    const led = await call('GET', '/api/mock/api1/ledger');
    for (const r of (JSON.parse(led.body) as { rows: unknown[] }).rows) TrialResult.parse(r);
    const t = loadBatch(run, 'B1A')!.trials[0]!;
    const td = await call('GET', `/api/mock/api1/trial/${t.trialId}`);
    expect(td.status).toBe(200);
    expect(() => TrialDetail.parse(JSON.parse(td.body))).not.toThrow();
    expect((await call('POST', '/api/runs')).status).toBe(405);
    expect((await call('GET', '/api/live/api1/overview')).status).toBe(404);
    expect((await call('GET', '/api/mock/..%2Fx/overview')).status).toBe(404);
    expect((await call('GET', '/api/mock/api1/review-queue/r-01/..%2F..%2Frun.json')).status).toBe(404);
    expect((await call('GET', '/not-api')).status).toBe(-1); // passed through to the static server
  });
  it('review queue exposes aliases and media names only', async () => {
    const { run } = await buildMockRun({ root, runId: 'api2', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), pollIntervalMs: 1 });
    framesCommand(run);
    const q = await call('GET', '/api/mock/api2/review-queue');
    const parsed = ReviewQueue.parse(JSON.parse(q.body));
    expect(parsed.queue).toHaveLength(1);
    const t = loadBatch(run, 'B1A')!.trials[0]!;
    for (const w of [t.trialId, 'GROUNDED', 'OPEN', 'REASONER', 'reference', 'threshold', 'angle']) expect(q.body).not.toContain(w);
    expect(parsed.queue[0]?.timestamps?.['early_0.png']).toBe(0);
    const f = parsed.queue[0]!.files[0]!;
    expect((await call('GET', `/api/mock/api2/review-queue/${parsed.queue[0]!.alias}/${f}`)).status).toBe(200);
    expect((await call('GET', `/api/mock/api2/review-queue/${parsed.queue[0]!.alias}/frames.json`)).status).toBe(404);
    const media = `/api/mock/api2/media/${t.trialId}/1/strip_0.png`;
    expect((await call('HEAD', media, { range: 'bytes=0-7' })).status).toBe(206);
    expect((await call('GET', media.replace('/mock/', '/live/'))).status).toBe(404);
    expect((await call('GET', media.replace('strip_0.png', '..%2F..%2Fcaption.json'))).status).toBe(404);
    const capture = await call('HEAD', '/api/mock/api2/captures/A4/start.png');
    expect(capture.status).toBe(200);
    expect(capture.type).toBe('image/png');
    expect((await call('GET', '/api/mock/api2/captures/A4/recording')).status).toBe(404);

  });
});
