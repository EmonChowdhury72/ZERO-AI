export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type Chunk = { text?: string; finish?: string };
export type Options = { apiKey: string; model: string; maxOutputTokens: number; signal: AbortSignal };
export type Provider = { stream(messages: ChatMessage[], options: Options): AsyncGenerator<Chunk> };
export class AIError extends Error {
  code: string; status: number; retryAfter?: number;
  constructor(code: string, status: number, message: string, retryAfter?: number) {
    super(message); this.code = code; this.status = status; this.retryAfter = retryAfter;
  }
}
