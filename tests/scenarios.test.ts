import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildMockRun, writeFixtureExperimentFiles } from '../src/core/fixture';
import { writeLedger } from '../src/core/ledger';
import { initProtocol, freezeProtocol, freezeBatch } from '../src/core/protocolOps';
import { writeReport } from '../src/core/report';
import { initRun } from '../src/core/runDir';
import { runBatch } from '../src/core/runner';
import { MockProvider } from '../src/provider/mock';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ponr-scn-'));
  process.env['PONR_EXPERIMENT_DIR'] = join(root, 'experiment');
  process.env['PONR_ARTIFACTS'] = root;
});
const fast = { pollIntervalMs: 1 } as const;

describe('partial batches and exclusions', () => {
  it('an excluded slot stays visible as planned but unattempted, with its reason', async () => {
    const { run } = await buildMockRun({ root, runId: 'excl', batches: ['B1B'], excludeB1BSlotIndexes: [0] });
    const { loadProtocolAny } = await import('../src/core/layout');
    const slotId = loadProtocolAny(run).protocol.slots.filter((s) => s.batchId === 'B1B')[0]!.trialId;
    const p = new MockProvider('mock');
    await runBatch(run, { batchId: 'B1B', provider: p, ...fast });
    expect(p.submitCalls).not.toContain(slotId);
    const { rows, summary } = writeLedger(run);
    const row = rows.find((r) => r.trialId === slotId);
    expect(row?.excludedReason).toMatch(/SYNTHETIC fixture exclusion/);
    expect(row?.acceptedAttempt).toBeNull();
    const c = summary.primary[row!.condition as 'OPEN' | 'REASONER' | 'GROUNDED'];
    expect(c.excluded).toBeGreaterThanOrEqual(1);
    expect(c.planned).toBeGreaterThan(c.attempted);
  });
});

describe('report', () => {
  it('regenerating the report from the same records yields byte-identical HTML and labels mock data', async () => {
    const { run } = await buildMockRun({ root, runId: 'rep', batches: ['B1A'] });
    await runBatch(run, { batchId: 'B1A', provider: new MockProvider('mock'), ...fast });
    writeLedger(run);
    const p = writeReport(run);
    const a = readFileSync(p, 'utf8');
    writeLedger(run);
    const b = readFileSync(writeReport(run), 'utf8');
    expect(b).toBe(a);
    expect(a).toMatch(/MOCK/);
    expect(a.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]*>/g, ' ')).not.toMatch(/\d+(\.\d+)?%/);
  });
});

describe('freeze refusals', () => {
  it('protocol freeze needs two distinct names; a synthetic box is refused in a live run', async () => {
    const m = initRun('mock', 'fz', root);
    writeFixtureExperimentFiles();
    initProtocol(m, { deltaDeg: 5, durationSec: 5 });
    expect(() => freezeProtocol(m, ['only one'])).toThrow();
    expect(() => freezeProtocol(m, ['same', 'same'])).toThrow();
    const live = initRun('live', 'lv', root);
    expect(() => initProtocol(live, { deltaDeg: 5, durationSec: 5 })).toThrow(/SYNTHETIC/i);
  });
  it('a batch cannot be frozen before the protocol is', async () => {
    const m = initRun('mock', 'fz2', root);
    writeFixtureExperimentFiles();
    initProtocol(m, { deltaDeg: 5, durationSec: 5 });
    expect(() => freezeBatch(m, { batchId: 'B1A', by: ['a', 'b'] })).toThrow();
  });
});
