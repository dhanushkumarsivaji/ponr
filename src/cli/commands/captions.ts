import { readdirSync } from 'node:fs';
import { buildBatchCaptions, setStatedOutcome } from '../../captions/ops';
import { MockLLM } from '../../llm/mock';
import { openAiFromEnv } from '../../llm/openai';
import type { VisionLLM } from '../../llm/types';
import { buildTemplateCaption, parseBaseScene } from '../../captions/build';
import { loadBudget } from '../../core/llmBudget';
import { loadCaption } from '../../core/layout';
import { readJson } from '../../core/fsio';
import { experimentDir } from '../../core/protocolOps';
import { BatchId, CaptionStatedOutcome } from '../../core/schemas/common';
import { resolve } from 'node:path';
import { openFromFlags, optStr, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<number> {
  const [sub, ...rest] = args;
  const { values } = parse(rest, { ...RUN_OPTS, batch: { type: 'string' }, trial: { type: 'string' }, llm: { type: 'string' }, 'approve-llm': { type: 'boolean' }, outcome: { type: 'string' } });
  const r = openFromFlags(values);
  if (sub === 'build') {
    const llmMode = optStr(values['llm']);
    let reasoner: { llm: VisionLLM; budget: ReturnType<typeof loadBudget> } | undefined;
    if (llmMode !== undefined) {
      if (llmMode === 'openai') {
        if (r.info.mode === 'mock') throw new Error('--llm openai is not allowed in a mock run (use --llm mock)');
        if (!values['approve-llm']) throw new Error('paid LLM calls need --approve-llm, typed by a human');
        reasoner = { llm: openAiFromEnv(), budget: loadBudget(resolve(experimentDir(), 'llm-budget.json')) };
      } else {
      if (llmMode !== 'mock') throw new Error('--llm must be openai or mock');
      if (r.info.mode !== 'mock') throw new Error('--llm mock is allowed only in mock runs');
      const scene = parseBaseScene(readJson<unknown>(resolve(experimentDir(), 'base_scene.json')));
      const reply = (): string => JSON.stringify({ refined_prompt: JSON.stringify(buildTemplateCaption({ scene, condition: 'OPEN', reference: 'UNKNOWN', side: 'right', durationSec: 5, trialId: 'x' }).caption) });
      reasoner = { llm: new MockLLM([reply]), budget: loadBudget(resolve(experimentDir(), 'llm-budget.json')) };
      }
    }
    const batchId = BatchId.parse(str(values['batch'], 'batch'));
    if (batchId === 'B2' && !values['approve-llm']) throw new Error('REASONER captions require --llm and --approve-llm');
    const b = await buildBatchCaptions(r, { batchId, ...(reasoner ? { reasoner } : {}) });
    out(`built ${b.built.length} caption(s); failed ${b.failed.length}`);
    for (const id of b.built) { const c = loadCaption(r, id)!; out(`${id}: ${c.serializedBytes} bytes, hash ${c.serializedSha256.slice(0, 12)}…, lint ${c.lintFindings.length}`); }
    return b.failed.length > 0 ? 2 : 0;
  }
  if (sub === 'lint') {
    let bad = 0, n = 0;
    for (const t of readdirSync(r.path('trials'), { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const c = loadCaption(r, t.name); if (!c) continue; n++;
      if (c.lintFindings.length > 0) { bad++; out(`LINT ${t.name}: ${c.lintFindings.join(', ')}`); }
    }
    out(`${n} caption(s) checked, ${bad} with findings`);
    return bad > 0 ? 1 : 0;
  }
  if (sub === 'show') {
    const id = str(values['trial'], 'trial');
    const c = loadCaption(r, id); if (!c) throw new Error('caption not found');
    const ev = (c.structuredCaption as { events: Array<{ event_description: string }> }).events;
    out(`${id} [${c.condition}] stated outcome ${c.statedOutcome} (${c.statedOutcomeSource}); flags ${c.provenanceFlags.join(', ')}`);
    ev.forEach((e) => out(e.event_description));
    return 0;
  }
  if (sub === 'set-outcome') {
    setStatedOutcome(r, str(values['trial'], 'trial'), CaptionStatedOutcome.parse(str(values['outcome'], 'outcome')));
    out('stated outcome recorded (HUMAN_READ)');
    return 0;
  }
  throw new Error('usage: captions build|lint|show|set-outcome');
}
