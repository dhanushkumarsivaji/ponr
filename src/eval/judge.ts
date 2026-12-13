// Optional VLM evaluator. Input: nine frames under opaque names + indices + clip duration. Nothing else.
import { copyFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readJson, writeJsonAtomic } from '../core/fsio';
import { sha256String } from '../core/hash';
import { budgetedCall, assertCanSpend } from '../core/llmBudget';
import { attemptDir, llmCallsPath, loadFrozenProtocol } from '../core/layout';
import { listAllAttempts } from '../core/attempts';
import type { Run } from '../core/runDir';
import type { LlmBudget } from '../core/schemas/caption';
import { ConditionFlag, ObservedOutcome, PhysicalAnomaly } from '../core/schemas/common';
import { JudgeObservation } from '../core/schemas/evaluation';
import type { VisionLLM } from '../llm/types';
import { JUDGE_RUBRIC, rubricSha256 } from './rubric';
import { FramesFile, framesFilePath } from './frames';
import { z } from 'zod';

const Reply = z.object({
  observed: ObservedOutcome, observedUnknownReason: z.string().nullable().optional(), conditionFlags: z.array(ConditionFlag),
  physicalAnomalies: z.array(PhysicalAnomaly), evidenceFrameIndices: z.array(z.number().int()), rationale: z.string(),
});

export async function judgeAll(run: Run, llm: VisionLLM, budget: LlmBudget): Promise<{ judged: number; failed: string[] }> {
  const protocol = loadFrozenProtocol(run);
  if (protocol.hashes.judgeRubricSha256 !== rubricSha256()) throw new Error('rubric hash differs from the protocol: judge refuses to run');
  const attempts = listAllAttempts(run).filter((a) => a.accepted && existsSync(framesFilePath(run, a)));
  assertCanSpend(budget, llmCallsPath(run), 'judge', attempts.length * 2);
  let judged = 0;
  const failed: string[] = [];
  for (const a of attempts) {
    const ff = readJson(framesFilePath(run, a), FramesFile);
    if (!ff.decodable || ff.strip.length === 0) { failed.push(a.trialId); continue; }
    const tmp = mkdtempSync(join(tmpdir(), 'ponr-judge-'));
    const dir = attemptDir(run, a.trialId, a.attemptNumber);
    const names = ff.strip.map((s, i) => { const n = join(tmp, `frame_${i}.png`); copyFileSync(join(dir, s.path), n); return n; });
    const indices = ff.strip.map((_, i) => i);
    const userText = JSON.stringify({ frameIndices: indices, clipDurationSec: protocol.clipDurationSec });
    const ctx = { llm, runMode: run.info.mode, budget, callsPath: llmCallsPath(run) } as const;
    let parsed = tryParse((await budgetedCall({ ...ctx, purpose: 'JUDGE' }, { system: JUDGE_RUBRIC, userText, imagePaths: names, maxOutputTokens: 1024 })).text, indices);
    if (!parsed) parsed = tryParse((await budgetedCall({ ...ctx, purpose: 'JUDGE_REFORMAT' }, { system: JUDGE_RUBRIC, userText: userText + '\nReturn only the JSON object.', imagePaths: names, maxOutputTokens: 1024 })).text, indices);
    if (!parsed) { failed.push(a.trialId); continue; }
    const obs: JudgeObservation = JudgeObservation.parse({
      schemaVersion: 1, trialId: a.trialId, attemptNumber: a.attemptNumber, judgeModel: llm.modelId, rubricSha256: rubricSha256(), frameIndices: indices,
      observed: parsed.observed, ...(parsed.observedUnknownReason ? { observedUnknownReason: parsed.observedUnknownReason } : {}), conditionFlags: parsed.conditionFlags,
      physicalAnomalies: parsed.physicalAnomalies, evidenceFrameIndices: parsed.evidenceFrameIndices, rationale: parsed.rationale, requestSha256: sha256String(JUDGE_RUBRIC + userText + names.length),
    });
    writeJsonAtomic(`${dir}/judge.json`, obs);
    judged++;
  }
  return { judged, failed };
}

function tryParse(text: string, shown: number[]): z.infer<typeof Reply> | null {
  try {
    const r = Reply.safeParse(JSON.parse(text.trim()));
    if (!r.success) return null;
    if (!r.data.evidenceFrameIndices.every((i) => shown.includes(i))) return null;
    return r.data;
  } catch { return null; }
}
