import { AIError, type ChatMessage } from "./provider";
// Rough, deliberately cautious estimate: about one token per three UTF-8 bytes.
export const estimate = (text: string) => Math.ceil(new TextEncoder().encode(text).length / 3) + 4;
export function fit(system: string, history: ChatMessage[], budget: number): ChatMessage[] {
  let used = estimate(system), start = history.length;
  while (start > 0 && used + estimate(history[start - 1].content) <= budget) used += estimate(history[--start].content);
  if (start === history.length) throw new AIError("too_large", 413, "Your message is too long. Please shorten it.");
  while (history[start].role !== "user") start++;
  return [{ role: "system", content: system }, ...history.slice(start)];
}
