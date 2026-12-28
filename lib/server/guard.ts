import { AIError } from "./ai/provider";
export function guard(request: Request) {
  const host = request.headers.get("host") ?? "", origin = request.headers.get("origin");
  const sameOrigin = origin === null || origin === `http://${host}` || origin === `https://${host}`;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host.replace(/:\d+$/, "")) || !sameOrigin || request.headers.get("sec-fetch-site") === "cross-site")
    throw new AIError("forbidden", 403, "This endpoint accepts requests from this computer's app only.");
}
