import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readJson, writeJsonAtomic } from '../core/fsio';
import { sha256File, sha256String } from '../core/hash';
import { batchPath, captionPath, loadCaption, loadOracle, loadProtocolAny, loadTrialInput, trialDir, llmCallsPath } from '../core/layout';
import { baseScenePath, vendorDir } from '../core/protocolOps';
import type { Run } from '../core/runDir';
import { CaptionRecord, type LlmBudget } from '../core/schemas/caption';
import type { BatchId, CaptionStatedOutcome } from '../core/schemas/common';
import { syntheticOracle } from '../core/syntheticExploratory';
import { assertCanSpend } from '../core/llmBudget';
import type { VisionLLM } from '../llm/types';
import { buildTemplateCaption, makeCaptionRecord, parseBaseScene } from './build';
import { loadPolicy, runReasoner } from './reasoner';

export interface BuildCaptionsOpts {
  batchId: BatchId;
  reasoner?: { llm: VisionLLM; budget: LlmBudget };
}

function guardNotFrozen(run: Run, batchId: BatchId): void {
  if (existsSync(batchPath(run, batchId))) throw new Error(`batch ${batchId} is frozen; captions cannot change`);
}

export async function buildBatchCaptions(run: Run, o: BuildCaptionsOpts): Promise<{ built: string[]; failed: string[] }> {
  guardNotFrozen(run, o.batchId);
  const { protocol } = loadProtocolAny(run);
  const sceneFile = baseScenePath(run, protocol);
  if (protocol.syntheticExploratory && protocol.frozenAt && sha256File(sceneFile) !== protocol.hashes.baseSceneSha256) {
    throw new Error('synthetic base scene differs from the frozen protocol');
  }
  const scene = parseBaseScene(readJson<unknown>(sceneFile));
  const oracle = protocol.syntheticExploratory ? syntheticOracle(protocol) : loadOracle(run);
  const built: string[] = [];
  const failed: string[] = [];
  const slots = protocol.slots.filter((s) => s.batchId === o.batchId).sort((a, b) => a.order - b.order);
  if (slots.some((s) => s.condition === 'REASONER')) {
    if (!o.reasoner) throw new Error('REASONER captions need an LLM and a budget (--llm live --approve-llm, or --llm mock in a mock run)');
    if (protocol.hashes.reasonerPolicySha256 === null && run.info.mode !== 'mock') throw new Error('protocol has no reasoner policy hash: batch B2 is not possible in this run');
    if (/^synthetic/i.test(o.reasoner.budget.setBy) && run.info.mode !== 'mock') throw new Error('a synthetic fixture budget may not be used outside a mock run');
    assertCanSpend(o.reasoner.budget, llmCallsPath(run), 'reasoner', slots.length * 2);
  }
  for (const s of slots) {
    const orc = oracle.find((e) => e.angleId === s.angleId);
    if (s.condition === 'REASONER') {
      const policyPath = resolve(vendorDir(), 'pan2', 'system_prompt.md');
      const text = readFileSync(policyPath, 'utf8');
      const sha = sha256String(text);
      loadPolicy(policyPath, protocol.hashes.reasonerPolicySha256 ?? sha);
      const startImagePath = resolve(run.path(), 'captures', s.angleId, 'start.png');
      if (protocol.syntheticExploratory) {
        const input = loadTrialInput(run, protocol, s.angleId);
        if (!input || sha256File(startImagePath) !== input.startImageSha256) throw new Error('synthetic start image hash mismatch');
      }
      const rec = await runReasoner({
        ctx: { llm: o.reasoner!.llm, runMode: run.info.mode, budget: o.reasoner!.budget, callsPath: llmCallsPath(run) },
        policyText: text, policySha256: sha, durationSec: protocol.clipDurationSec, startImagePath,
        trialId: s.trialId, rawDir: trialDir(run, s.trialId),
      });
      if (!rec) { failed.push(s.trialId); continue; }
      writeJsonAtomic(captionPath(run, s.trialId), rec);
      built.push(s.trialId);
      continue;
    }
    if (!orc) throw new Error(`no oracle entry for ${s.angleId}; run capture check and oracle first`);
    const { caption, statedOutcome } = buildTemplateCaption({ scene, condition: s.condition, reference: orc.reference, side: protocol.box.leanDirection, durationSec: protocol.clipDurationSec, trialId: s.trialId, angleId: s.angleId });
    const rec = makeCaptionRecord({ trialId: s.trialId, condition: s.condition, caption, statedOutcome, statedOutcomeSource: 'BY_CONSTRUCTION', authoredBy: 'TEMPLATE' });
    writeJsonAtomic(captionPath(run, s.trialId), rec);
    built.push(s.trialId);
  }
  return { built, failed };
}

export function setStatedOutcome(run: Run, trialId: string, outcome: CaptionStatedOutcome): CaptionRecord {
  const { protocol } = loadProtocolAny(run);
  const slot = protocol.slots.find((s) => s.trialId === trialId);
  if (!slot) throw new Error('unknown trial');
  guardNotFrozen(run, slot.batchId);
  const rec = loadCaption(run, trialId);
  if (!rec) throw new Error('caption missing');
  if (rec.condition !== 'REASONER') throw new Error('stated outcome is set by construction except for REASONER captions');
  const next = CaptionRecord.parse({ ...rec, statedOutcome: outcome, statedOutcomeSource: 'HUMAN_READ' });
  writeJsonAtomic(captionPath(run, trialId), next);
  return next;
}
