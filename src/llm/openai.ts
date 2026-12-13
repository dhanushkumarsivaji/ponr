// OpenAI Chat Completions adapter. Gated: needs a key and an explicit model id; never has a default model.
// The key comes from the environment (loaded by the human from .env). It is never logged, stored or put in errors.
import { readFileSync } from 'node:fs';
import { redactString } from '../core/redact';
import type { LlmRequest, LlmResponse, VisionLLM } from './types';

export const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';

export interface OpenAiOptions {
  apiKey: string | undefined;
  modelId: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export class OpenAiLLM implements VisionLLM {
  readonly kind = 'live' as const;
  readonly modelId: string;
  private readonly key: string;
  private readonly f: typeof fetch;
  private readonly timeoutMs: number;

  constructor(o: OpenAiOptions) {
    if (!o.apiKey) throw new Error('LLM_API_KEY is not set: put it in .env and load it into your shell (this tool never reads .env)');
    if (!o.modelId) throw new Error('LLM_MODEL_ID is not set: name the OpenAI model explicitly (there is no default)');
    this.key = o.apiKey;
    this.modelId = o.modelId;
    this.f = o.fetchImpl ?? fetch;
    this.timeoutMs = o.timeoutMs ?? 120_000;
  }

  async complete(req: LlmRequest): Promise<LlmResponse> {
    const content: Part[] = [{ type: 'text', text: req.userText }];
    for (const p of req.imagePaths) {
      content.push({ type: 'image_url', image_url: { url: `data:image/png;base64,${readFileSync(p).toString('base64')}` } });
    }
    const body = {
      model: this.modelId,
      messages: [{ role: 'system', content: req.system }, { role: 'user', content }],
      max_completion_tokens: req.maxOutputTokens,
    };
    let res: Response;
    try {
      res = await this.f(OPENAI_CHAT_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.key}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      throw new Error(`OpenAI request failed: ${redactString(e instanceof Error ? e.message : String(e))}`);
    }
    const raw = await res.text();
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${redactString(raw).slice(0, 300)}`);
    let json: { choices?: Array<{ message?: { content?: unknown } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    try { json = JSON.parse(raw) as typeof json; } catch { throw new Error('OpenAI returned a non-JSON body'); }
    const text = json.choices?.[0]?.message?.content;
    if (typeof text !== 'string') throw new Error('OpenAI reply has no text content');
    const u = json.usage;
    return { text, ...(typeof u?.prompt_tokens === 'number' && typeof u.completion_tokens === 'number' ? { usage: { inputTokens: u.prompt_tokens, outputTokens: u.completion_tokens } } : {}) };
  }
}

/** Builds the adapter from the process environment. Names only; values are never printed. */
export function openAiFromEnv(): OpenAiLLM {
  return new OpenAiLLM({ apiKey: process.env['LLM_API_KEY'] ?? process.env['OPENAI_API_KEY'], modelId: process.env['LLM_MODEL_ID'] });
}
