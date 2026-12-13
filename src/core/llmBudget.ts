// Dollar-based LLM budget controls (spec 4.13). Fails closed.
import { existsSync } from 'node:fs';
import { appendJsonl, readJson, readJsonl } from './fsio';
import { sha256Canonical } from './hash';
import { LlmBudget, LlmCallRecord } from './schemas/caption';
import type { LlmRequest, LlmResponse, VisionLLM } from '../llm/types';

export type LlmPurpose = LlmCallRecord['purpose'];

export function loadBudget(path: string): LlmBudget {
  if (!existsSync(path)) throw new Error(`LLM budget file missing: ${path}. Real LLM calls are refused.`);
  return readJson(path, LlmBudget);
}

export function spentUsd(callsPath: string): number {
  return readJsonl(callsPath, LlmCallRecord).reduce((s, c) => s + c.costUsd, 0);
}

function basePurpose(p: LlmPurpose): 'reasoner' | 'judge' {
  return p.startsWith('REASONER') ? 'reasoner' : 'judge';
}

/** Worst-case projection incl. one retry per planned call at the assumed maximum. */
export function projectWorstCaseUsd(budget: LlmBudget, purpose: 'reasoner' | 'judge', plannedCalls: number): number {
  const per = budget.assumedMaxUsdPerCall[purpose];
  if (per === null) throw new Error(`assumedMaxUsdPerCall.${purpose} is not set: real LLM calls are refused`);
  return per * plannedCalls * 2;
}

export function assertCanSpend(budget: LlmBudget, callsPath: string, purpose: 'reasoner' | 'judge', plannedCalls: number): { projectedUsd: number; spentUsd: number } {
  const projected = projectWorstCaseUsd(budget, purpose, plannedCalls);
  const spent = spentUsd(callsPath);
  if (spent + projected > budget.maxUsd + 1e-12) {
    throw new Error(`budget exceeded: spent ${spent} + worst case ${projected} > cap ${budget.maxUsd}`);
  }
  const used = readJsonl(callsPath, LlmCallRecord).filter((c) => basePurpose(c.purpose) === purpose).length;
  if (used + plannedCalls > budget.maxCalls[purpose]) throw new Error(`call-count limit for ${purpose} would be exceeded`);
  return { projectedUsd: projected, spentUsd: spent };
}

export function computeCost(budget: LlmBudget, model: string, purpose: LlmPurpose, usage?: { inputTokens: number; outputTokens: number }): { costUsd: number; basis: 'COMPUTED_FROM_USAGE' | 'ASSUMED_MAX' } {
  const price = budget.models[model];
  const assumed = budget.assumedMaxUsdPerCall[basePurpose(purpose)];
  if (usage && price && price.inputUsdPerMTok !== null && price.outputUsdPerMTok !== null) {
    return { costUsd: (usage.inputTokens * price.inputUsdPerMTok + usage.outputTokens * price.outputUsdPerMTok) / 1e6, basis: 'COMPUTED_FROM_USAGE' };
  }
  if (assumed === null) throw new Error('no usage/price and no assumed maximum: cannot charge call');
  return { costUsd: assumed, basis: 'ASSUMED_MAX' };
}

export interface BudgetedCallCtx {
  llm: VisionLLM;
  runMode: 'live' | 'mock' | 'replay';
  budget: LlmBudget;
  callsPath: string;
  purpose: LlmPurpose;
}

/** Every LLM call goes through here: mode check, per-call cap re-check, cost accounting and ledger line. */
export async function budgetedCall(ctx: BudgetedCallCtx, req: LlmRequest): Promise<LlmResponse> {
  if (/^synthetic/i.test(ctx.budget.setBy) && ctx.runMode !== 'mock') throw new Error('a synthetic fixture budget may not authorise spending outside a mock run');
  if (ctx.llm.kind === 'mock' && ctx.runMode !== 'mock') throw new Error('mock LLM may only be used in mock runs');
  if (ctx.llm.kind === 'live' && ctx.runMode === 'mock') throw new Error('live LLM may not be used in a mock run');
  assertCanSpend(ctx.budget, ctx.callsPath, basePurpose(ctx.purpose), 1);
  let ok = false;
  let resp: LlmResponse | undefined;
  try {
    resp = await ctx.llm.complete(req);
    ok = true;
  } finally {
    const cost = computeCost(ctx.budget, ctx.llm.modelId, ctx.purpose, resp?.usage);
    appendJsonl(ctx.callsPath, {
      at: new Date().toISOString(),
      mode: ctx.llm.kind,
      purpose: ctx.purpose,
      model: ctx.llm.modelId,
      requestSha256: sha256Canonical({ s: req.system, u: req.userText, i: req.imagePaths.map((p) => p.split(/[\\/]/).pop()) }),
      imageCount: req.imagePaths.length,
      ...(resp?.usage ? { usage: resp.usage } : {}),
      costUsd: cost.costUsd,
      costBasis: cost.basis,
      ok,
    } satisfies LlmCallRecord);
  }
  if (!resp) throw new Error('unreachable');
  return resp;
}
