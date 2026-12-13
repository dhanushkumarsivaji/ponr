import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it } from 'vitest';
import { writeFixtureExperimentFiles } from '../src/core/fixture';
import { buildMockCaptures } from '../src/core/fixture';
import { openRun } from '../src/core/runDir';
import { existsSync } from 'node:fs';
import { actionHandler } from '../src/server/actions';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponr-act-'));
  process.env['PONR_EXPERIMENT_DIR'] = join(root, 'experiment');
  process.env['PONR_ARTIFACTS'] = root;
  process.env['PONR_NO_FSYNC'] = '1';
  delete process.env['PONR_READONLY'];
});

interface Resp { status: number; body: Record<string, unknown> }
async function http(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Promise<Resp> {
  const req = Object.assign(Readable.from([Buffer.from(body === undefined ? '' : JSON.stringify(body))]), {
    method, url, headers: { host: '127.0.0.1:4173', 'content-type': 'application/json', ...headers },
  });
  let out = '';
  let status = 200;
  const done = new Promise<void>((resolve) => {
    const res = { statusCode: 200, setHeader: () => undefined, end: (d?: string) => { out = d ?? ''; status = res.statusCode; resolve(); } };
    actionHandler(req as never, res as never, () => { status = -1; resolve(); });
  });
  await done;
  return { status, body: out ? (JSON.parse(out) as Record<string, unknown>) : {} };
}
async function act(mode: string, runId: string, action: string, params: unknown = {}): Promise<{ status: string; lines: string[]; error?: string }> {
  const r = await http('POST', '/api/action', { mode, runId, action, params });
  expect(r.status, JSON.stringify(r.body)).toBe(202);
  for (let i = 0; i < 400; i++) {
    const j = await http('GET', `/api/job/${String(r.body['jobId'])}`);
    if (j.body['status'] !== 'running') return j.body as never;
    await new Promise((x) => setTimeout(x, 25));
  }
  throw new Error('job did not finish');
}
const names = ['Owner A', 'Owner B'];

describe('dashboard actions (mock run, same core guards as the CLI)', () => {
  it('runs the whole guided chain and enforces the human-typed gates', async () => {
    writeFixtureExperimentFiles();
    expect((await act('mock', 'g1', 'run.create')).status).toBe('done');
    expect((await act('mock', 'g1', 'protocol.init', { delta: 5, duration: 5 })).status).toBe('done');
    buildMockCaptures(openRun('mock', 'g1', root)); // the physical capture step stays outside the web app
    expect((await act('mock', 'g1', 'captions.build', { batch: 'B1A' })).status).toBe('done');
    expect((await act('mock', 'g1', 'protocol.freeze', { by: ['Same', 'Same'] })).status).toBe('failed'); // two distinct names
    expect((await act('mock', 'g1', 'protocol.freeze', { by: names })).status).toBe('done');
    expect((await act('mock', 'g1', 'batch.freeze', { batch: 'B1A', by: names })).status).toBe('done');
    const bad = await act('mock', 'g1', 'authorize', { batches: ['B1A'], trialCap: 1, attemptCap: 2, by: names, note: 'x', confirm: 'wrong' });
    expect(bad.status).toBe('failed'); expect(bad.error).toMatch(/confirm/);
    expect((await act('mock', 'g1', 'authorize', { batches: ['B1A'], trialCap: 1, attemptCap: 2, by: names, note: 'first clip', confirm: 'g1' })).status).toBe('done');
    const dry = await act('mock', 'g1', 'run', { batch: 'B1A', dryRun: true });
    expect(dry.status).toBe('done'); expect(dry.lines.join('\n')).toMatch(/DRY-RUN/);
    expect(((await http('GET', '/api/mock/g1/state')).body['attemptsCounted'])).toBe(0);
    expect((await act('mock', 'g1', 'run', { batch: 'B1A', dryRun: false })).status).toBe('done');
    const st = (await http('GET', '/api/mock/g1/state')).body as { attemptsCounted: number; batches: Array<{ batchId: string; accepted: number }>; provider: Record<string, boolean> };
    expect(st.attemptsCounted).toBe(1); expect(st.batches.find((b) => b.batchId === 'B1A')?.accepted).toBe(1);
    expect(JSON.stringify(st)).not.toMatch(/sk-|rk_|Bearer/);
    const again = await act('mock', 'g1', 'run', { batch: 'B1A', dryRun: false });
    expect(again.lines.join('\n')).toMatch(/blocked 1/); // finished trial is never regenerated
  });
  it('refuses cross-origin, non-local hosts, wrong content type, unknown actions and read-only mode', async () => {
    const ok = { mode: 'mock', runId: 'x1', action: 'run.create', params: {} };
    expect((await http('POST', '/api/action', ok, { origin: 'http://evil.example' })).status).toBe(403);
    expect((await http('POST', '/api/action', ok, { host: 'evil.example' })).status).toBe(403);
    expect((await http('POST', '/api/action', ok, { 'content-type': 'text/plain' })).status).toBe(403);
    expect((await http('GET', '/api/action')).status).toBe(405);
    expect((await act('mock', 'x1', 'rm -rf')).status).toBe('failed');
    process.env['PONR_READONLY'] = '1';
    expect((await http('POST', '/api/action', ok)).status).toBe(403);
  });
  it('live: the protocol step refuses a synthetic box and nothing is submitted', async () => {
    writeFixtureExperimentFiles();
    expect((await act('live', 'lv1', 'run.create')).status).toBe('done');
    const r = await act('live', 'lv1', 'protocol.init', { delta: 5, duration: 5 });
    expect(r.status).toBe('failed'); expect(r.error).toMatch(/SYNTHETIC/i);
    const run = await act('live', 'lv1', 'run', { batch: 'B1A', dryRun: false, approveLive: 'x' });
    expect(run.status).toBe('failed');
  });
  it('deletes demo runs only: needs the typed id, refuses live runs, clears all demos', async () => {
    writeFixtureExperimentFiles();
    await act('mock', 'd1', 'run.create'); await act('mock', 'd2', 'run.create'); await act('live', 'keep1', 'run.create');
    const wrong = await act('mock', 'd1', 'run.delete', { confirm: 'nope' });
    expect(wrong.status).toBe('failed'); expect(existsSync(join(root, 'mock', 'd1'))).toBe(true);
    expect((await act('mock', 'd1', 'run.delete', { confirm: 'd1' })).status).toBe('done');
    expect(existsSync(join(root, 'mock', 'd1'))).toBe(false);
    const live = await act('live', 'keep1', 'run.delete', { confirm: 'keep1' });
    expect(live.status).toBe('failed'); expect(live.error).toMatch(/evidence/); expect(existsSync(join(root, 'live', 'keep1'))).toBe(true);
    expect((await act('mock', 'x', 'run.delete', { confirm: '../live/keep1' })).status).toBe('failed');
    expect((await act('mock', 'all', 'runs.clearDemos')).status).toBe('done');
    expect(existsSync(join(root, 'mock', 'd2'))).toBe(false);
    expect(existsSync(join(root, 'live', 'keep1'))).toBe(true);
  });
});
