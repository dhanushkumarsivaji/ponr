import { resolve } from 'node:path';
import { MockLLM } from '../../llm/mock';
import { openAiFromEnv } from '../../llm/openai';
import { judgeAll } from '../../eval/judge';
import { loadBudget } from '../../core/llmBudget';
import { experimentDir } from '../../core/protocolOps';
import { openFromFlags, optStr, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<number> {
  const { values } = parse(args, { ...RUN_OPTS, llm: { type: 'string' }, 'approve-llm': { type: 'boolean' } });
  const r = openFromFlags(values);
  const mode = optStr(values['llm']);
  if (mode === 'openai') {
    if (r.info.mode === 'mock') throw new Error('--llm openai is not allowed in a mock run');
    if (!values['approve-llm']) throw new Error('paid LLM calls need --approve-llm, typed by a human');
    const jr = await judgeAll(r, openAiFromEnv(), loadBudget(resolve(experimentDir(), 'llm-budget.json')));
    out(`judged ${jr.judged}; failed ${jr.failed.length} (the human review stays the label of record)`);
    return 0;
  }
  if (mode !== 'mock' || r.info.mode !== 'mock') throw new Error('judge requires --llm mock in a mock run, or --llm openai --approve-llm in a live run');
  const llm = new MockLLM([JSON.stringify({ observed: 'UNKNOWN', observedUnknownReason: 'REVIEWER_UNSURE', conditionFlags: [], physicalAnomalies: [], evidenceFrameIndices: [0], rationale: 'MOCK judge output; not a real evaluation.' })]);
  const j = await judgeAll(r, llm, loadBudget(resolve(experimentDir(), 'llm-budget.json')));
  out(`judged ${j.judged}; failed ${j.failed.length}`);
  return 0;
}
