import { Msg, reply } from "./mock";
// Phase III: replace with a server-backed, streaming implementation of this signature.
export function ask(history: Msg[], signal: AbortSignal, retry = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!retry && history.at(-1)?.text.toLowerCase() === "simulate error") reject(new Error("demo"));
      else resolve(reply);
    }, 900);
    signal.addEventListener("abort", () => { clearTimeout(timer); reject(new Error("aborted")); });
  });
}
