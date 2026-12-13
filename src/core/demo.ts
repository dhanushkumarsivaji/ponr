// End-to-end MOCK experiment. Every record is SYNTHETIC: it validates the harness, never FastPAN2.
import { listAllAttempts } from './attempts';
import { expectedFreeMotionDeg } from './physics';
import { buildMockRun, FIXTURE_BOX, FIXTURE_BUDGET } from './fixture';
import { writeLedger } from './ledger';
import { loadBatch, loadFrozenProtocol } from './layout';
import { pitchData, recordCheckpoint, exportRun, validateRun, verifyCheckpoint } from './results';
import { writeReport } from './report';
import { runBatch } from './runner';
import { readJson, writeJsonAtomic } from './fsio';
import { experimentDir } from './protocolOps';
import { join, resolve } from 'node:path';
import type { Run } from './runDir';
import { MockProvider } from '../provider/mock';
import { framesCommand } from '../eval/frames';
import { AliasMap } from '../eval/frames';
import { addReview, measureAttemptFrame, startStateCommand } from '../eval/review';
import { existsSync } from 'node:fs';
import { aliasMapPath } from './layout';
import { reviewFile } from '../eval/review';

export interface DemoResult { run: Run; lines: string[]; validationFailures: string[]; checkpointOk: boolean }

export async function runMockDemo(root: string, runId: string, log: (l: string) => void = () => undefined): Promise<DemoResult> {
  // Fixture inputs and pitch output live under the artifacts root, never in the real experiment/ or docs/ folders.
  const scoped = join(root, '_mock-inputs', runId);
  const prev = { exp: process.env['PONR_EXPERIMENT_DIR'], docs: process.env['PONR_DOCS_DIR'] };
  process.env['PONR_EXPERIMENT_DIR'] = join(scoped, 'experiment');
  process.env['PONR_DOCS_DIR'] = join(scoped, 'docs');
  try {
    return await runMockDemoScoped(root, runId, log);
  } finally {
    if (prev.exp === undefined) delete process.env['PONR_EXPERIMENT_DIR']; else process.env['PONR_EXPERIMENT_DIR'] = prev.exp;
    if (prev.docs === undefined) delete process.env['PONR_DOCS_DIR']; else process.env['PONR_DOCS_DIR'] = prev.docs;
  }
}

async function runMockDemoScoped(root: string, runId: string, log: (l: string) => void): Promise<DemoResult> {
  writeJsonAtomic(resolve(experimentDir(), 'llm-budget.json'), FIXTURE_BUDGET);
  const { run } = await buildMockRun({ root, runId, batches: ['B1A', 'B1B', 'B2', 'B3'] });
  const lines: string[] = [];
  const say = (l: string): void => { lines.push(l); log(l); };
  say('SYNTHETIC MOCK RUN — not FastPAN2 results');
  const provider = new MockProvider('mock', [null, { kind: 'http', status: 429 }]);
  const protocol = loadFrozenProtocol(run);
  // Evaluate every accepted clip that has no review yet, with SYNTHETIC measurements and reviews.
  const evaluate = (): void => {
    framesCommand(run);
    const map = AliasMap.parse(readJson<unknown>(aliasMapPath(run)));
    const attempts = listAllAttempts(run).filter((a) => a.accepted);
    for (const [alias, ref] of Object.entries(map.aliases)) {
      const a = attempts.find((x) => x.trialId === ref.trialId && x.attemptNumber === ref.attemptNumber)!;
      if (existsSync(reviewFile(run, a))) continue;
      const slot = protocol.slots.find((s) => s.trialId === a.trialId)!;
      const bt = loadBatch(run, slot.batchId)!.trials.find((t) => t.trialId === a.trialId)!;
      const th = protocol.thresholdDeg;
      const mag = Math.abs(bt.signedMeasuredAngleDeg);
      const dir = mag >= th ? 1 : -1;
      const special = slot.condition === 'GROUNDED' && slot.angleId === 'A2' ? -8 : slot.condition === 'OPEN' && slot.angleId === 'A1' ? 4.6 : 0;
      for (const f of [0, 1, 2] as const) {
        measureAttemptFrame(run, { alias, frame: f, directDeg: mag + dir * expectedFreeMotionDeg(FIXTURE_BOX, Math.abs(mag - th), f / 24) + special, direction: 'right', by: 'synthetic-fixture' });
      }
      let observed: string = bt.reference;
      if (slot.condition === 'OPEN' && slot.angleId === 'A3') observed = 'RECOVER';
      if (slot.condition === 'CONTRADICTORY') observed = bt.captionStatedOutcome;
      if (slot.condition === 'REASONER' && slot.angleId === 'A4') observed = 'STAYS_TILTED';
      addReview(run, { alias, observed, evidenceSufficient: true, reviewer: 'synthetic-fixture-reviewer', reviewerKnewSetup: true, ...(slot.condition === 'OPEN' && slot.angleId === 'A2' ? { anomalies: ['NON_RIGID_DEFORMATION'] } : {}) });
    }
    startStateCommand(run);
  };
  for (const b of ['B1A', 'B1B', 'B2'] as const) {
    const s = await runBatch(run, { batchId: b, provider, pollIntervalMs: 1 });
    say(`${b}: submitted ${s.submitted}, accepted ${s.accepted}`);
  }
  evaluate();
  writeLedger(run);
  recordCheckpoint(run, 'after-primary'); // taken BEFORE the contradiction stretch runs
  const s3 = await runBatch(run, { batchId: 'B3', provider, pollIntervalMs: 1 });
  say(`B3: submitted ${s3.submitted}, accepted ${s3.accepted}`);
  evaluate();
  const { summary } = writeLedger(run);
  writeReport(run);
  say(`primary trial-level counts: ${JSON.stringify(summary.trialLevel)}`);
  const failures = validateRun(run).map((f) => `${f.trialId}: ${f.reason}`);
  failures.forEach((f) => say(`VALIDATION FAIL ${f}`));
  pitchData(run);
  const exp = exportRun(run);
  say(`export ${exp.files} files`);
  const v = verifyCheckpoint(run, 'after-primary');
  say(v.ok ? 'checkpoint verified' : `checkpoint FAILED ${v.problems.join(';')}`);
  return { run, lines, validationFailures: failures, checkpointOk: v.ok };
}
