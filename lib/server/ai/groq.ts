import "server-only";
import { AIError, type Chunk, type Provider } from "./provider";
const URL_ = "https://api.groq.com/openai/v1/chat/completions";
function httpError(res: Response) {
  const wait = Number(res.headers.get("retry-after")) || undefined;
  if (res.status === 401 || res.status === 403) return new AIError("auth", 502, "The AI provider rejected the server's credentials or access.");
  if (res.status === 429) return new AIError("rate_limit", 429, "The AI quota is exhausted for now. Wait before trying again.", wait);
  if (res.status === 413) return new AIError("too_large", 413, "The request is too large for the current AI quota.");
  if (res.status >= 500) return new AIError("unavailable", 503, "The AI provider is temporarily unavailable.", wait);
  return new AIError("provider", 502, "The AI provider rejected the request.");
}
export const groq: Provider = {
  async *stream(messages, o) {
    const res = await fetch(URL_, {
      method: "POST", signal: o.signal,
      headers: { authorization: `Bearer ${o.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ model: o.model, messages, stream: true, max_completion_tokens: o.maxOutputTokens, reasoning_effort: "low", include_reasoning: false }),
    });
    if (!res.ok || !res.body) { await res.body?.cancel(); throw httpError(res); }
    const reader = res.body.getReader(), decoder = new TextDecoder();
    const abort = () => { reader.cancel().catch(() => {}); };
    o.signal.addEventListener("abort", abort, { once: true });
    const broken = () => new AIError("incomplete", 502, "The response was interrupted before it finished.");
    const malformed = () => new AIError("malformed", 502, "The AI provider sent an unreadable response.");
    let buffer = "", finish = "", hasText = false;
    // Completion is reported once, only after the stream has ended cleanly.
    const completion = (): Chunk => {
      if (!finish) throw broken();
      if (finish !== "stop" && finish !== "length") throw new AIError("provider", 502, "The AI provider could not complete the response.");
      if (!hasText) throw new AIError("empty", 502, "The AI provider returned an empty response.");
      return { finish };
    };
    try {
      while (true) {
        const { done, value } = await reader.read().catch(() => { throw o.signal.aborted ? o.signal.reason : broken(); });
        o.signal.throwIfAborted();
        buffer += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
        if (buffer.length > 200_000) throw malformed();
        const lines = buffer.split("\n"); buffer = lines.pop()!;
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") { yield completion(); return; }
          let json;
          try { json = JSON.parse(data); } catch { throw malformed(); }
          if (typeof json !== "object" || json === null) throw malformed();
          if (json.error) throw new AIError("provider", 502, "The AI provider reported an error.");
          const choice = json.choices?.[0];
          // Only answer text is forwarded; reasoning fields are never read.
          const text = choice?.delta?.content;
          if (text) {
            if (finish || typeof text !== "string") throw malformed();
            hasText ||= text.trim() !== "";
            yield { text };
          }
          if (choice?.finish_reason) finish = String(choice.finish_reason);
        }
        if (done) break;
      }
      yield completion();
    } finally { o.signal.removeEventListener("abort", abort); await reader.cancel().catch(() => {}); }
  },
};
