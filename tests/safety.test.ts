import { appendFileSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { listAllAttempts } from '../src/core/attempts';
import { buildMockRun } from '../src/core/fixture';
import { authPath, loadBatch } from '../src/core/layout';
import { exportRun, validateRun } from '../src/core/results';
import { runBatch } from '../src/core/runner';
import { framesCommand } from '../src/eval/frames';
import { measureAttemptFrame, reviewNext } from '../src/eval/review';
import { MockProvider } from '../src/provider/mock';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponr-safe-'));
  process.env['PONR_EXPERIMENT_DIR'] = join(root, 'experiment');
});
const fast = { pollIntervalMs: 1 } as const;

describe('re-running a batch never resubmits a failed trial', () => {
  it.each([
    ['moderated', [{ kind: 'generation', code: 'moderated' }]],
    ['double 429', [{ kind: 'http', status: 429 }, { kind: 'http', status: 429 }]],
  ] as const)('%s: second runBatch makes zero submit calls', async (_n, failures) => {
    const { run } = await buildMockRun({ root, runId: `g-${_n.replace(' ', '')}`, batches: ['B1A'] });
    const p = new MockProvider('mock', [...failures] as never);
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    const before = p.submitCalls.length;
    const again = await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(p.submitCalls.length).toBe(before);
    expect(again.blocked.length).toBe(1);
  });
  it('TIMED_OUT trial is blocked on re-run', async () => {
    const { run } = await buildMockRun({ root, runId: 'g-to', batches: ['B1A'] });
    const p = new MockProvider('mock', [{ kind: 'poll-timeout' }]);
    await runBatch(run, { batchId: 'B1A', provider: p, jobTimeoutMs: 30, pollIntervalMs: 5 });
    const n = p.submitCalls.length;
    await runBatch(run, { batchId: 'B1A', provider: p, ...fast });
    expect(p.submitCalls.length).toBe(n);
  });
});

describe('review and measure output withholds the setup', () => {
  it('reviewNext and measureAttemptFrame never expose trial id, condition, caption, angle or reference', async () => {
    const { run } = await buildMockRun({ root, runId: 'lk1', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    framesCommand(run);
    const next = reviewNext(run)!;
    const t = loadBatch(run, 'B1A')!.trials[0]!;
    const out = JSON.stringify({ alias: next.alias, help: next.help }) + JSON.stringify(measureAttemptFrame(run, { alias: next.alias, frame: 0, directDeg: 20, direction: 'right', by: 'tester' }));
    for (const forbidden of [t.trialId, 'GROUNDED', 'REASONER', 'CONTRADICTORY', 'OPEN', 'threshold', 'caption', 'angleId', 'measured']) {
      expect(out.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
    expect(next.alias).toMatch(/^r-\d\d$/);
  });
});

describe('validate-run catches broken records', () => {
  it('passes for a clean run', async () => {
    const { run } = await buildMockRun({ root, runId: 'v0', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    // before evaluation only the not-yet-done steps are reported, nothing about the run's integrity
    expect(validateRun(run).map((f) => f.reason).sort()).toEqual(['accepted clip has no review', 'accepted clip has no start-state record', 'ledger.json has not been generated']);
  });
  it('fails when the authorization chain is tampered with', async () => {
    const { run } = await buildMockRun({ root, runId: 'v1', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    const lines = readFileSync(authPath(run), 'utf8').split('\n').filter(Boolean);
    const rec = JSON.parse(lines[0]!) as Record<string, unknown>;
    rec['cumulativeAttemptCap'] = 500;
    writeFileSync(authPath(run), JSON.stringify(rec) + '\n');
    expect(validateRun(run).length).toBeGreaterThan(0);
  });
  it('fails when an accepted clip file is altered', async () => {
    const { run } = await buildMockRun({ root, runId: 'v2', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    const a = listAllAttempts(run)[0]!;
    appendFileSync(join(run.dir, 'trials', a.trialId, 'attempts', String(a.attemptNumber), 'clip.mp4'), 'x');
    expect(validateRun(run).length).toBeGreaterThan(0);
  });
});

describe('export aborts on a secret', () => {
  it('planted key => export throws and leaves no export dir', async () => {
    const { run } = await buildMockRun({ root, runId: 'x1', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    writeFileSync(join(run.dir, 'notes.txt'), 'REACTOR_API_KEY=rk_abcdefgh12345678');
    expect(() => exportRun(run)).toThrow(/secret/);
    expect(() => readdirSync(join(run.dir, 'export'))).toThrow();
  });
});

function snapshot(dir: string): string {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const n of readdirSync(d).sort()) {
      const p = join(d, n);
      const s = statSync(p);
      if (s.isDirectory()) walk(p); else out.push(`${p}:${s.size}:${s.mtimeMs}`);
    }
  };
  walk(dir);
  return out.join('\n');
}

describe('mock demo isolation', () => {
  it('leaves the real experiment/ and docs/ untouched', async () => {
    const { runMockDemo } = await import('../src/core/demo');
    delete process.env['PONR_EXPERIMENT_DIR'];
    const before = snapshot(resolve('experiment')) + snapshot(resolve('docs'));
    await runMockDemo(root, 'iso1');
    expect(snapshot(resolve('experiment')) + snapshot(resolve('docs'))).toBe(before);
  }, 180_000);
});
