import { validSources, type Source } from "./evidence";
import { reply, type Msg } from "./mock";
export type Mode = "live" | "mock" | "unknown";
export type Outcome = { text: string; mock: boolean; truncated?: boolean; notice?: string; error?: boolean; retryAfter?: number; sources?: Source[] };
export const MAX_MESSAGE = 4000;
const CUT = "This response reached the length limit and is cut off.";
export const canSubmit = (text: string, busy: boolean, cooldown: number) =>
  !busy && !cooldown && text.trim().length > 0 && text.trim().length <= MAX_MESSAGE;
export const toMode = (value: unknown): Mode => (value === "live" || value === "mock" ? value : "unknown");
export function disclosure(mode: Mode) {
  const state = mode === "live" ? "Live mode: messages and recent context are sent to Groq, an external AI provider."
    : mode === "mock" ? "Mock mode was last reported: replies are fixed demonstrations."
    : "AI mode is not confirmed: messages may be sent to Groq, an external AI provider.";
  return `${state} Do not submit confidential, personal or unpublished research. Verify answers and references.`;
}
// The notice check covers answers saved by v0.3.0, before the truncated flag existed.
const isTruncated = (m: Msg) => m.truncated === true || m.notice === CUT;

// Only complete, genuine turns become context. Nothing is shortened.
export function toContext(history: Msg[]) {
  const evidence = Boolean(history.at(-1)?.refs);
  let list = history.filter(m => m.role === "user" ? m.text.length <= MAX_MESSAGE
    : !evidence && !m.error && !m.mock && !isTruncated(m) && m.text.trim() && m.text !== reply && m.text.length <= 12_000)
    .map(m => ({ role: m.role, content: m.role === "assistant" ? m.text.replace(/\[S\d[^\]]*\]/g, "") : m.text })).slice(-30);
  while (list.length > 1 && (list[0].role !== "user" || new TextEncoder().encode(JSON.stringify(list)).length > 90_000)) list = list.slice(1);
  return list;
}

const seconds = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(Math.ceil(v), 86_400) : undefined);

export async function ask(history: Msg[], o: { signal: AbortSignal; stage?: number; onText(text: string): void; onMode?(mode: Mode): void }): Promise<Outcome> {
  let text = "", mock = false, sources: Source[] | undefined;
  const refs = history.at(-1)?.refs;
  const failed = (notice: string, retryAfter?: number): Outcome => ({ text, mock, sources, error: true, notice, retryAfter });
  if ((history.at(-1)?.text.length ?? 0) > MAX_MESSAGE) return failed("This message exceeds 4,000 characters. Send a shorter one.");
  try {
    const res = await fetch("/api/chat", { method: "POST", signal: o.signal, headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: toContext(history), stage: o.stage, sources: refs }) });
    mock = res.headers.get("x-ai-mode") === "mock";
    o.onMode?.(toMode(res.headers.get("x-ai-mode")));
    if (!res.ok || !res.body) {
      const e = (await res.json().catch(() => null)) ?? {};
      return failed(typeof e.message === "string" ? e.message : `The request failed (HTTP ${res.status}).`, seconds(e.retryAfter));
    }
    const reader = res.body.getReader(), decoder = new TextDecoder();
    const stop = () => { reader.cancel().catch(() => {}); };
    o.signal.addEventListener("abort", stop, { once: true });
    let buffer = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        o.signal.throwIfAborted();
        buffer += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
        const lines = buffer.split("\n"); buffer = lines.pop()!;
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event?.type === "sources" && refs && !sources && !text && validSources(event.sources)
            && event.sources.length === refs.length && event.sources.every((s: Source, i: number) => s.requested === refs[i])) sources = event.sources;
          else if (refs && !sources && event?.type !== "error") return failed("The server did not supply the selected sources.");
          else if (event?.type === "delta" && typeof event.text === "string" && event.text) { text += event.text; o.onText(text); }
          else if (event?.type === "done" && (event.finish === "stop" || event.finish === "length")
            && (event.truncated === undefined || event.truncated === (event.finish === "length"))) {
            if (!text.trim()) return failed("The AI returned an empty response.");
            const truncated = event.finish === "length";
            return { text, mock, sources, truncated, notice: truncated ? CUT : undefined };
          } else if (event?.type === "error" && typeof event.message === "string" && event.message)
            return failed(`${event.message} The response is incomplete.`, seconds(event.retryAfter));
          else return failed("The server sent an invalid response. The response is incomplete.");
        }
        if (done) return failed("The connection ended early. The response is incomplete.");
      }
    } finally { o.signal.removeEventListener("abort", stop); stop(); }
  } catch {
    return failed(o.signal.aborted ? "Stopped. The response is incomplete." : "The connection failed. The response is incomplete.");
  }
}

// A failed regeneration keeps the earlier good answer.
export function settle(history: Msg[], r: Outcome, previous?: Msg): Msg[] {
  if (r.error && previous && !previous.error) return [...history, { ...previous, truncated: isTruncated(previous), notice: `${isTruncated(previous) ? CUT + " " : ""}Regeneration failed. ${r.notice}` }];
  return [...history, { role: "assistant", text: r.text, mock: r.mock, truncated: r.truncated, error: r.error, notice: r.notice, sources: r.sources }];
}
