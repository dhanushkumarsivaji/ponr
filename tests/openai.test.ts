import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OpenAiLLM, OPENAI_CHAT_URL } from '../src/llm/openai';
import { budgetedCall } from '../src/core/llmBudget';
import type { LlmBudget } from '../src/core/schemas/caption';

const KEY = 'sk-testtesttesttesttest12345';
const budget: LlmBudget = { schemaVersion: 1, maxUsd: 5, setBy: 'tester', setAt: 'now', models: { m1: { inputUsdPerMTok: 1, outputUsdPerMTok: 2, pricingSource: 't', pricingReadAt: 'n' } }, assumedMaxUsdPerCall: { reasoner: 0.1, judge: 0.1 }, maxCalls: { reasoner: 5, judge: 5 } };

describe('OpenAI adapter (fake fetch, no network)', () => {
  it('refuses to construct without a key or an explicit model', () => {
    expect(() => new OpenAiLLM({ apiKey: undefined, modelId: 'm1' })).toThrow(/LLM_API_KEY/);
    expect(() => new OpenAiLLM({ apiKey: KEY, modelId: undefined })).toThrow(/LLM_MODEL_ID/);
  });
  it('sends bearer auth, the system/user messages and base64 images; parses text and usage', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":1}' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200 }); }) as unknown as typeof fetch;
    const dir = mkdtempSync(join(tmpdir(), 'ponr-oa-'));
    writeFileSync(join(dir, 'a.png'), 'png');
    const llm = new OpenAiLLM({ apiKey: KEY, modelId: 'm1', fetchImpl: f });
    const r = await llm.complete({ system: 'SYS', userText: 'USER', imagePaths: [join(dir, 'a.png')], maxOutputTokens: 100 });
    expect(r).toEqual({ text: '{"ok":1}', usage: { inputTokens: 10, outputTokens: 5 } });
    expect(calls[0]!.url).toBe(OPENAI_CHAT_URL);
    expect((calls[0]!.init.headers as Record<string, string>)['authorization']).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(calls[0]!.init.body)) as { model: string; max_completion_tokens: number; messages: Array<{ role: string; content: unknown }> };
    expect(body.model).toBe('m1'); expect(body.max_completion_tokens).toBe(100);
    expect(body.messages[0]).toEqual({ role: 'system', content: 'SYS' });
    expect(JSON.stringify(body.messages[1])).toContain('data:image/png;base64,');
  });
  it('errors never contain the key', async () => {
    const f = (async () => new Response(`bad key ${KEY}`, { status: 401 })) as unknown as typeof fetch;
    const llm = new OpenAiLLM({ apiKey: KEY, modelId: 'm1', fetchImpl: f });
    await expect(llm.complete({ system: 's', userText: 'u', imagePaths: [], maxOutputTokens: 5 })).rejects.toThrow(/HTTP 401/);
    await llm.complete({ system: 's', userText: 'u', imagePaths: [], maxOutputTokens: 5 }).catch((e: Error) => expect(e.message).not.toContain(KEY));
  });
  it('is refused in a mock run by the budget gate', async () => {
    const f = (async () => new Response('{}', { status: 200 })) as unknown as typeof fetch;
    const llm = new OpenAiLLM({ apiKey: KEY, modelId: 'm1', fetchImpl: f });
    const dir = mkdtempSync(join(tmpdir(), 'ponr-oa2-'));
    await expect(budgetedCall({ llm, runMode: 'mock', budget, callsPath: join(dir, 'calls.jsonl'), purpose: 'REASONER' }, { system: 's', userText: 'u', imagePaths: [], maxOutputTokens: 5 })).rejects.toThrow(/live LLM may not be used in a mock run/);
  });
  it('is charged from usage in a live run and logged without the key', async () => {
    const f = (async () => new Response(JSON.stringify({ choices: [{ message: { content: 'hi' } }], usage: { prompt_tokens: 1000, completion_tokens: 500 } }), { status: 200 })) as unknown as typeof fetch;
    const llm = new OpenAiLLM({ apiKey: KEY, modelId: 'm1', fetchImpl: f });
    const dir = mkdtempSync(join(tmpdir(), 'ponr-oa3-'));
    const calls = join(dir, 'calls.jsonl');
    await budgetedCall({ llm, runMode: 'live', budget, callsPath: calls, purpose: 'REASONER' }, { system: 's', userText: 'u', imagePaths: [], maxOutputTokens: 5 });
    const line = (await import('node:fs')).readFileSync(calls, 'utf8');
    expect(line).toContain('COMPUTED_FROM_USAGE'); expect(line).not.toContain(KEY);
  });
});
