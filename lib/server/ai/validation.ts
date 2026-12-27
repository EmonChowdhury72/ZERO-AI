import { stages } from "../../mock";
import { AIError, type ChatMessage } from "./provider";
const bad = (message: string) => new AIError("invalid_request", 400, message);
const only = (o: unknown, keys: string[]): o is Record<string, unknown> =>
  typeof o === "object" && o !== null && !Array.isArray(o) && Object.keys(o).every(k => keys.includes(k));
export function validate(body: unknown): { messages: ChatMessage[]; stage?: number } {
  if (!only(body, ["messages", "stage"])) throw bad("Only messages and stage are accepted.");
  const { messages, stage } = body;
  if (!Array.isArray(messages) || !messages.length || messages.length > 40) throw bad("Send between 1 and 40 messages.");
  for (const m of messages) {
    if (!only(m, ["role", "content"]) || (m.role !== "user" && m.role !== "assistant")) throw bad("Each message needs a user or assistant role and content.");
    if (typeof m.content !== "string" || !m.content.trim() || m.content.length > (m.role === "user" ? 4000 : 12000)) throw bad("A message is empty or too long.");
  }
  if (messages.at(-1).role !== "user") throw bad("The last message must be from the user.");
  if (stage !== undefined && !(Number.isInteger(stage) && (stage as number) >= 0 && (stage as number) < stages.length)) throw bad("Unknown roadmap stage.");
  return { messages: messages as ChatMessage[], stage: stage as number | undefined };
}
