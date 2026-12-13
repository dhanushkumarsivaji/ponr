import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { buildBatchCaptions, setStatedOutcome } from '../src/captions/ops';
import { appendAuthorization } from '../src/core/authorize';
import { captureAdd, computeOracle } from '../src/core/captureOps';
import { FIXTURE_BUDGET } from '../src/core/fixture';
import { sha256File } from '../src/core/hash';
import { loadCaption, loadCapture } from '../src/core/layout';
import { writeLedger } from '../src/core/ledger';
import { freezeBatch, freezeProtocol, initProtocol } from '../src/core/protocolOps';
import { validateRun } from '../src/core/results';
import { initRun } from '../src/core/runDir';
import { runBatch } from '../src/core/runner';
import { dryRunProvider } from '../src/provider/select';
import { ProviderError, type WorldModelProvider } from '../src/provider/types';

it('prepares six provenance-tagged synthetic trials and permits one authorized submission per slot', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ponr-synthetic-'));
  try {
    const run = initRun('live', 'synthetic-exploratory', root);
    const protocol = initProtocol(run, { syntheticExploratory: true, deltaDeg: 5, durationSec: 5 });
    expect(protocol.slots).toHaveLength(6);
    expect(protocol.slots.every((s) => s.seed === 1000)).toBe(true);
    expect(protocol.slots.map((s) => [s.angleId, s.condition])).toEqual([
      ['A4', 'GROUNDED'], ['A1', 'OPEN'], ['A1', 'GROUNDED'], ['A4', 'OPEN'], ['A1', 'REASONER'], ['A4', 'REASONER'],
    ]);
    for (const angle of ['A1', 'A4'] as const) {
      expect(loadCapture(run, angle)).toBeNull();
      const start = protocol.syntheticExploratory!.starts[angle];
      const png = readFileSync(run.path(start.startImagePath));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1248, 704]);
      expect(sha256File(run.path(start.startImagePath))).toBe(start.startImageSha256);
    }
    expect(() => captureAdd(run, { angleId: 'A1', startFrame: 0, fps: 60 })).toThrow('rendered starts');
    expect(computeOracle(run).entries.map((e) => [e.signedMeasuredAngleDeg, e.reference, e.angleSource])).toEqual([
      [15.784, 'RECOVER', 'SYNTHETIC_CONTROLLED'], [45.784, 'TOPPLE', 'SYNTHETIC_CONTROLLED'],
    ]);
    await buildBatchCaptions(run, { batchId: 'B1A' });
    await buildBatchCaptions(run, { batchId: 'B1B' });
    const owners = ['Owner One', 'Owner Two'];
    freezeProtocol(run, owners);
    expect(() => initProtocol(run, { syntheticExploratory: true, deltaDeg: 5, durationSec: 5 })).toThrow('already initialised');

    const openSlot = protocol.slots.find((s) => s.condition === 'OPEN')!;
    const neutralCaption = loadCaption(run, openSlot.trialId)!.serializedCaption;
    const complete = vi.fn(async () => ({ text: JSON.stringify({ refined_prompt: neutralCaption }) }));
    const reasoner = await buildBatchCaptions(run, { batchId: 'B2', reasoner: {
      llm: { kind: 'live', modelId: 'offline-test-double', complete },
      budget: { ...FIXTURE_BUDGET, setBy: 'offline test owner' },
    } });
    expect(complete).toHaveBeenCalledTimes(2);
    for (const trial of reasoner.built) setStatedOutcome(run, trial, 'NONE');
    const batches = ['B1A', 'B1B', 'B2'] as const;
    for (const batchId of batches) freezeBatch(run, { batchId, by: owners });
    const approval = { addBatches: [...batches], trialCap: 6, attemptCap: 6, by: owners, note: 'offline test', confirm: run.info.runId };
    expect(() => appendAuthorization(run, { ...approval, attemptCap: 7 })).toThrow('capped at six');
    const auth = appendAuthorization(run, approval);
    for (const batchId of batches) {
      const dry = await runBatch(run, { batchId, provider: dryRunProvider(run), dryRun: true });
      expect(dry.lines.filter((l) => l.startsWith('DRY-RUN'))).toHaveLength(protocol.slots.filter((s) => s.batchId === batchId).length);
    }
    writeLedger(run);
    expect(validateRun(run)).toEqual([]);
    expect(existsSync(run.path('captures', 'A4', 'capture.json'))).toBe(false);

    const prepare = vi.fn(async () => ({ prepared: {}, requestSummary: {}, requestBytes: 0 }));
    const submit = vi.fn(async () => { throw new ProviderError('offline', 'TEST_TRANSIENT', 429); });
    const provider: WorldModelProvider = { ...dryRunProvider(run), sourceMode: 'live', name: 'reactor', model: 'reactor/fast-pan2', prepare, submit };
    await expect(runBatch(run, { batchId: 'B1A', provider })).rejects.toThrow('approve-live');
    await runBatch(run, { batchId: 'B1A', provider, approveLive: auth.authId });
    await runBatch(run, { batchId: 'B1A', provider, approveLive: auth.authId });
    expect(submit).toHaveBeenCalledTimes(1);
    const path = run.path(protocol.syntheticExploratory!.starts.A1.startImagePath);
    writeFileSync(path, 'tampered');
    await expect(runBatch(run, { batchId: 'B2', provider, dryRun: true })).rejects.toThrow('differs from the frozen batch');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
