export interface LlmRequest {
  system: string;
  userText: string;
  imagePaths: string[];
  maxOutputTokens: number;
}
export interface LlmResponse {
  text: string;
  usage?: { inputTokens: number; outputTokens: number };
}
export interface VisionLLM {
  readonly modelId: string;
  /** 'mock' adapters may only be used in mock runs. */
  readonly kind: 'live' | 'mock';
  complete(req: LlmRequest): Promise<LlmResponse>;
}
