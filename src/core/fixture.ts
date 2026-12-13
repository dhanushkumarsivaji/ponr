// SYNTHETIC mock fixture builder. Everything it produces is labelled mock and is never a real result.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { writeJsonAtomic } from './fsio';
import { buildBatchCaptions } from '../captions/ops';
import { SCENE_FOR_FIXTURE } from './fixtureScene';
import { captureAdd, captureCheck, computeOracle, measureCapture } from './captureOps';
import { expectedFreeMotionDeg, thresholdDeg } from './physics';
import { freezeBatch, freezeProtocol, initProtocol, experimentDir } from './protocolOps';
import { appendAuthorization } from './authorize';
import { initRun, type Run } from './runDir';
import { ALL_ASSUMPTIONS, type AngleId, type BatchId } from './schemas/common';
import type { CaptureInput } from './schemas/capture';
import { MockLLM } from '../llm/mock';
import { setStatedOutcome } from '../captions/ops';
import type { LlmBudget } from './schemas/caption';

export const FIXTURE_BOX = { widthCm: 10, heightCm: 20, dimensionUncertaintyCm: 0.1, massNote: 'SYNTHETIC EXAMPLE: empty rigid box (10 x 20 cm example only)', leanDirection: 'right', measurementMethod: 'SYNTHETIC EXAMPLE' } as const;
const REAL: Record<AngleId, 'RECOVER' | 'TOPPLE'> = { A1: 'RECOVER', A2: 'RECOVER', A3: 'TOPPLE', A4: 'TOPPLE' };

export function writeFixtureExperimentFiles(): void {
  if (!process.env['PONR_EXPERIMENT_DIR']) throw new Error('refusing to write synthetic fixtures: set PONR_EXPERIMENT_DIR to an isolated directory first');
  mkdirSync(experimentDir(), { recursive: true });
  writeJsonAtomic(resolve(experimentDir(), 'box.json'), FIXTURE_BOX);
  writeJsonAtomic(resolve(experimentDir(), 'base_scene.json'), SCENE_FOR_FIXTURE);
}

export function buildMockCaptures(run: Run): void {
  const th = thresholdDeg(FIXTURE_BOX.widthCm, FIXTURE_BOX.heightCm);
  const targets: Record<AngleId, number> = { A1: th - 15, A2: th - 5, A3: th + 5, A4: th + 15 };
  for (const a of ['A1', 'A2', 'A3', 'A4'] as AngleId[]) {
    const t = targets[a];
    captureAdd(run, { angleId: a, fps: 120, startFrame: 240, synthetic: { tiltDeg: t } });
    const dir = run.path('captures', a);
    const input: CaptureInput = {
      schemaVersion: 1, angleId: a, realObservedOutcome: REAL[a], realOutcomeLabeledBy: 'synthetic-fixture', surfaceLevelDeg: 0.3, pivotSlipObserved: false,
      assumptions: ALL_ASSUMPTIONS.map((id) => ({ id, status: 'SUPPORTED' as const, note: 'SYNTHETIC fixture evidence note' })),
    };
    writeJsonAtomic(`${dir}/capture.input.json`, input);
    const move = (t >= th ? 1 : -1) * expectedFreeMotionDeg(FIXTURE_BOX, Math.abs(t - th), 0.1);
    const who = 'synthetic-fixture';
    measureCapture(run, a, 'start', { directDeg: t, direction: 'right', measuredBy: who });
    measureCapture(run, a, 'before', { directDeg: t, direction: 'right', measuredBy: who });
    measureCapture(run, a, 'after', { directDeg: t + move, direction: 'right', measuredBy: who });
    const rec = captureCheck(run, a);
    if (!rec.captureValid) throw new Error(`fixture capture ${a} invalid: ${rec.captureInvalidReasons.join(',')}`);
  }
  const o = computeOracle(run);
  if (o.warnings.length > 0) throw new Error(`fixture oracle warnings: ${o.warnings.join('; ')}`);
}

export const FIXTURE_BUDGET: LlmBudget = { schemaVersion: 1, maxUsd: 5, setBy: 'synthetic-fixture', setAt: 'fixture', models: {}, assumedMaxUsdPerCall: { reasoner: 0.2, judge: 0.2 }, maxCalls: { reasoner: 20, judge: 20 } };

export interface MockFixtureOpts { root: string; runId: string; batches?: BatchId[]; excludeInB1B?: string[]; excludeB1BSlotIndexes?: number[]; reasonerOutcomes?: Array<'RECOVER' | 'TOPPLE'> }

/** Builds a complete mock run up to authorized batches. Returns the run and the authorizations by batch. */
export async function buildMockRun(o: MockFixtureOpts): Promise<{ run: Run; authIds: string[] }> {
  writeFixtureExperimentFiles();
  const run = initRun('mock', o.runId, o.root);
  initProtocol(run, { deltaDeg: 5, durationSec: 5 });
  buildMockCaptures(run);
  const names = ['Owner A', 'Owner B'];
  const batches = o.batches ?? ['B1A', 'B1B'];
  for (const b of batches) await buildBatchCaptions(run, { batchId: b, ...(b === 'B2' ? { reasoner: { llm: await reasonerMock(), budget: FIXTURE_BUDGET } } : {}) });
  freezeProtocol(run, names);
  const authIds: string[] = [];
  let trialCap = 0;
  let attemptCap = 0;
  for (const b of batches) {
    if (b === 'B2') {
      const { loadProtocolAny } = await import('./layout');
      const p = loadProtocolAny(run).protocol;
      p.slots.filter((s) => s.batchId === 'B2').forEach((s, i) => setStatedOutcome(run, s.trialId, (o.reasonerOutcomes ?? ['RECOVER', 'RECOVER', 'TOPPLE', 'TOPPLE'])[i] ?? 'TOPPLE'));
    }
  }
  for (const b of batches) {
    const { loadProtocolAny: lpa } = await import('./layout');
    const b1bIds = lpa(run).protocol.slots.filter((s) => s.batchId === 'B1B').map((s) => s.trialId);
    const ids = [...(o.excludeInB1B ?? []), ...(o.excludeB1BSlotIndexes ?? []).map((i) => b1bIds[i]!)];
    const exclude = b === 'B1B' ? ids.map((t) => ({ trialId: t, reason: 'SYNTHETIC fixture exclusion' })) : [];
    const { batch } = freezeBatch(run, { batchId: b, by: names, exclude });
    trialCap += batch.trials.length;
    attemptCap += batch.trials.length + 2;
    const a = appendAuthorization(run, { addBatches: [b], trialCap, attemptCap, by: names, note: 'synthetic mock authorization', confirm: run.info.runId });
    authIds.push(a.authId);
  }
  return { run, authIds };
}

async function reasonerMock(): Promise<MockLLM> {
  const { buildTemplateCaption } = await import('../captions/build');
  const { parseBaseScene } = await import('../captions/build');
  const { readJson } = await import('./fsio');
  const scene = parseBaseScene(readJson<unknown>(resolve(experimentDir(), 'base_scene.json')));
  const mk = (): string => JSON.stringify({ refined_prompt: JSON.stringify(buildTemplateCaption({ scene, condition: 'OPEN', reference: 'UNKNOWN', side: 'right', durationSec: 5, trialId: 'x' }).caption) });
  return new MockLLM([mk]);
}
