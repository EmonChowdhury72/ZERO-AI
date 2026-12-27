// Lets Node resolve extensionless TypeScript imports and stubs "server-only", as Next does.
import { register } from "node:module";
const hook = `export async function resolve(s, c, next) {
  if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  try { return await next(s, c); } catch (e) { if (s.startsWith(".")) return next(s + ".ts", c); throw e; }
}`;
register("data:text/javascript," + encodeURIComponent(hook));
