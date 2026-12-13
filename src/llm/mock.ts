import type { LlmRequest, LlmResponse, VisionLLM } from './types';

/** Deterministic mock LLM. Never makes a network call. */
export class MockLLM implements VisionLLM {
  readonly kind = 'mock' as const;
  readonly modelId = 'mock-llm';
  readonly requests: LlmRequest[] = [];
  private i = 0;
  constructor(private readonly replies: Array<string | ((r: LlmRequest) => string)>, private readonly withUsage = true) {}
  async complete(req: LlmRequest): Promise<LlmResponse> {
    this.requests.push(req);
    const r = this.replies[Math.min(this.i++, this.replies.length - 1)];
    if (r === undefined) throw new Error('MockLLM: no reply configured');
    const text = typeof r === 'function' ? r(req) : r;
    return { text, ...(this.withUsage ? { usage: { inputTokens: 1000, outputTokens: 500 } } : {}) };
  }
}
