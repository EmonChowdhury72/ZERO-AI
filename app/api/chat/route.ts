import { reply } from "../../../lib/mock";
import { estimate, fit } from "../../../lib/server/ai/context";
import { groq } from "../../../lib/server/ai/groq";
import { AIError, type Chunk } from "../../../lib/server/ai/provider";
import { block, maxConcurrent, reserve } from "../../../lib/server/ai/quota";
import { systemPrompt } from "../../../lib/server/ai/system-prompt";
import { validate } from "../../../lib/server/ai/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// In-flight requests in this process. Each entry has its own owner token.
const active = new Map<string, symbol>();
const num = (name: string, fallback: number, max: number) => Math.min(Number(process.env[name]) > 0 ? Number(process.env[name]) : fallback, max);
const fail = (e: AIError) => Response.json({ type: "error", code: e.code, message: e.message, retryAfter: e.retryAfter },
  { status: e.status, headers: e.retryAfter ? { "retry-after": String(e.retryAfter) } : {} });
const safe = (e: unknown, timedOut: boolean) => timedOut ? new AIError("timeout", 504, "The AI request timed out.")
  : e instanceof AIError ? e : new AIError("unavailable", 502, "Could not reach the AI provider.");

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];
function guard(request: Request) {
  const host = request.headers.get("host") ?? "", origin = request.headers.get("origin");
  const sameOrigin = origin === null || origin === `http://${host}` || origin === `https://${host}`;
  if (!LOCAL.includes(host.replace(/:\d+$/, "")) || !sameOrigin || request.headers.get("sec-fetch-site") === "cross-site")
    throw new AIError("forbidden", 403, "The AI endpoint accepts requests from this computer's app only.");
}
async function readLimited(request: Request, max = 100_000) {
  const large = new AIError("too_large", 413, "The request is too large.");
  if (Number(request.headers.get("content-length")) > max) throw large;
  const reader = request.body?.getReader(), decoder = new TextDecoder();
  let text = "", size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.byteLength) > max) { await reader.cancel().catch(() => {}); throw large; }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export function GET(request: Request) {
  try { guard(request); } catch (e) { return fail(safe(e, false)); }
  return Response.json({ mode: process.env.AI_MODE || "mock" }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request): Promise<Response> {
  let release = () => {};
  try {
    guard(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AIError("invalid_request", 415, "Send JSON.");
    const raw = await readLimited(request);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { throw new AIError("invalid_request", 400, "Invalid JSON."); }
    const { messages, stage } = validate(body);
    const mode = process.env.AI_MODE || "mock";
    if (mode === "mock") return ndjson(mode, async send => { send({ type: "delta", text: reply }); send({ type: "done", finish: "stop" }); });

    const apiKey = process.env.GROQ_API_KEY, model = process.env.AI_MODEL || "openai/gpt-oss-120b";
    if (mode !== "live" || (process.env.AI_PROVIDER || "groq") !== "groq" || !["openai/gpt-oss-120b", "openai/gpt-oss-20b"].includes(model) || !apiKey)
      throw new AIError("config", 500, "Live AI is not configured correctly on the server.");
    const context = fit(systemPrompt(stage), messages, num("AI_MAX_INPUT_TOKENS", 3500, 6000));

    request.signal.throwIfAborted();
    const key = JSON.stringify([stage, messages.map(m => [m.role, m.content])]);
    if (active.has(key)) throw new AIError("duplicate", 409, "This request is already being answered.");
    if (active.size >= maxConcurrent()) throw new AIError("busy", 429, "Another response is still being generated.", 5);
    const maxOutputTokens = num("AI_MAX_OUTPUT_TOKENS", 1500, 3000);
    reserve(context.reduce((sum, m) => sum + estimate(m.content), 0) + maxOutputTokens);
    const owner = Symbol();
    active.set(key, owner);
    // Safe to call repeatedly: it never removes a newer request's entry.
    release = () => { if (active.get(key) === owner) active.delete(key); };

    const stop = new AbortController();
    const timeout = AbortSignal.timeout(num("AI_TIMEOUT_MS", 60_000, 120_000));
    const signal = AbortSignal.any([request.signal, stop.signal, timeout]);
    const chunks = groq.stream(context, { apiKey, model, maxOutputTokens, signal });
    // Read the first chunk before responding, so early provider errors keep their status.
    let next: IteratorResult<Chunk>;
    try { next = await chunks.next(); } catch (e) {
      const error = safe(e, timeout.aborted);
      if (error.code === "rate_limit") block(error.retryAfter ?? 60);
      throw error;
    }
    const done = release;
    return ndjson(mode, async send => {
      try {
        while (!next.done) {
          const { text, finish } = next.value;
          if (finish) { send({ type: "done", finish, truncated: finish === "length" }); break; }
          send({ type: "delta", text });
          next = await chunks.next();
        }
      } catch (e) {
        const { code, message } = safe(e, timeout.aborted);
        send({ type: "error", code, message });
      } finally { done(); await chunks.return(undefined).catch(() => {}); }
    }, () => { stop.abort(); done(); });
  } catch (e) {
    release();
    return fail(safe(e, false));
  }
}

function ndjson(mode: string, run: (send: (event: object) => void) => Promise<void>, onCancel?: () => void) {
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      void run(event => { if (open) c.enqueue(new TextEncoder().encode(JSON.stringify(event) + "\n")); })
        .finally(() => { if (open) { open = false; c.close(); } });
    },
    cancel() { open = false; onCancel?.(); },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store", "x-ai-mode": mode } });
}
