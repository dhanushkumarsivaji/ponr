// Reasoner path: official policy unchanged as system message; neutral request only. Spec Phase 3 items 6-9.
import { existsSync, readFileSync } from 'node:fs';
import { writeJsonAtomic } from '../core/fsio';
import { sha256String } from '../core/hash';
import { budgetedCall, type BudgetedCallCtx } from '../core/llmBudget';
import type { CaptionRecord } from '../core/schemas/caption';
import { CaptionSchema, validateCaption, type Caption } from './captionSchema';
import { makeCaptionRecord } from './build';
import { NEUTRAL_REQUEST } from './templates';

export const OFFICIAL_POLICY_SHA256 = 'cf2b8356c664c62c8727204661617cd66807d9ca57cf2ff9ff7441db338eb894';

export function loadPolicy(path: string, expectedSha256: string): string {
  if (!existsSync(path)) throw new Error(`reasoner policy missing: ${path}`);
  const text = readFileSync(path, 'utf8');
  const got = sha256String(text);
  if (got !== expectedSha256) throw new Error(`reasoner policy hash ${got} != protocol ${expectedSha256}`);
  return text;
}

export function buildReasonerUserText(durationSec: number): string {
  return JSON.stringify({ original_prompt: NEUTRAL_REQUEST, duration_sec: durationSec });
}

function parseReply(text: string, durationSec: number): { caption?: Caption; error?: string } {
  let outer: unknown;
  try { outer = JSON.parse(text.trim()); } catch { return { error: 'reply is not JSON' }; }
  const rp = (outer as { refined_prompt?: unknown })?.refined_prompt;
  if (typeof rp !== 'string') return { error: 'reply lacks string refined_prompt' };
  let inner: unknown;
  try { inner = JSON.parse(rp); } catch { return { error: 'refined_prompt is not valid JSON' }; }
  const errs = validateCaption(inner, durationSec);
  if (errs.length > 0) return { error: errs.slice(0, 6).join('; ') };
  return { caption: CaptionSchema.parse(inner) };
}

export interface ReasonerArgs {
  ctx: Omit<BudgetedCallCtx, 'purpose'>;
  policyText: string;
  policySha256: string;
  durationSec: number;
  startImagePath: string;
  trialId: string;
  rawDir: string; // raw replies are saved here
}

/** At most two calls per trial (one correction). Never hand-fixes output. Returns null when both replies fail the schema. */
export async function runReasoner(a: ReasonerArgs): Promise<CaptionRecord | null> {
  const user = buildReasonerUserText(a.durationSec);
  const first = await budgetedCall({ ...a.ctx, purpose: 'REASONER' }, { system: a.policyText, userText: user, imagePaths: [a.startImagePath], maxOutputTokens: 4096 });
  writeJsonAtomic(`${a.rawDir}/reasoner_raw_1.json`, { reply: first.text });
  let res = parseReply(first.text, a.durationSec);
  let calls = 1;
  if (!res.caption) {
    const second = await budgetedCall({ ...a.ctx, purpose: 'REASONER_CORRECTION' }, {
      system: a.policyText,
      userText: `${user}\n\nYour previous reply was rejected: ${res.error}. Reply again with only the JSON object {"refined_prompt": "..."}.`,
      imagePaths: [a.startImagePath], maxOutputTokens: 4096,
    });
    calls = 2;
    writeJsonAtomic(`${a.rawDir}/reasoner_raw_2.json`, { reply: second.text });
    res = parseReply(second.text, a.durationSec);
  }
  if (!res.caption) return null;
  return makeCaptionRecord({
    trialId: a.trialId, condition: 'REASONER', caption: res.caption, statedOutcome: 'UNKNOWN', statedOutcomeSource: 'UNSET',
    authoredBy: 'LLM_REASONER', inputPrompt: NEUTRAL_REQUEST, reasoner: { model: a.ctx.llm.modelId, policySha256: a.policySha256, calls },
  });
}
