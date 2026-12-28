import { AIError } from "./provider";
// Rolling windows held in one process. Reservations are never refunded.
let used: { at: number; tokens: number }[] = [];
let blockedUntil = 0;
const limit = (name: string, fallback: number, max: number) => {
  const n = Math.floor(Number(process.env[name]));
  return n > 0 ? Math.min(n, max) : fallback;
};
const deny = (message: string, ms: number) => new AIError("rate_limit", 429, message, Math.max(1, Math.ceil(ms / 1000)));
export const maxConcurrent = () => limit("AI_MAX_CONCURRENT", 2, 5);
export function reset() { used = []; blockedUntil = 0; }
export function block(seconds: number) { blockedUntil = Math.max(blockedUntil, Date.now() + seconds * 1000); }
export function reserve(tokens: number, now = Date.now(), peek = false) {
  if (now < blockedUntil) throw deny("The AI provider asked us to wait.", blockedUntil - now);
  used = used.filter(u => now - u.at < 86_400_000);
  const windows = [
    { ms: 60_000, requests: limit("AI_RPM", 5, 30), tokens: limit("AI_TPM", 6000, 8000), name: "minute" },
    { ms: 86_400_000, requests: limit("AI_RPD", 80, 1000), tokens: limit("AI_TPD", 150_000, 200_000), name: "day" },
  ];
  for (const w of windows) {
    if (tokens > w.tokens) throw new AIError("too_large", 413, "This request exceeds the configured token limit.");
    const inside = used.filter(u => now - u.at < w.ms);
    let count = inside.length, total = inside.reduce((sum, u) => sum + u.tokens, 0), wait = 0;
    for (const u of inside) {
      if (count < w.requests && total + tokens <= w.tokens) break;
      count--; total -= u.tokens; wait = u.at + w.ms - now;
    }
    if (wait) throw deny(`Local ${w.name} limit reached. Please wait.`, wait);
  }
  if (!peek) used.push({ at: now, tokens });
}
