import test from "node:test";
import assert from "node:assert/strict";
const { POST } = await import("../app/api/chat/route.ts");
const quota = await import("../lib/server/ai/quota.ts");
const user = content => ({ role: "user", content });
const call = (body, signal, host = "localhost:3000") => POST(new Request("http://localhost:3000/api/chat", { method: "POST", signal,
  headers: { host, "content-type": "application/json" }, body: JSON.stringify(body) }));
const clear = () => ["AI_MAX_OUTPUT_TOKENS", "AI_MAX_INPUT_TOKENS", "AI_RPD", "AI_TPM", "AI_TPD", "AI_MAX_CONCURRENT"].forEach(k => delete process.env[k]);
const live = (env = {}) => quota.reset() ?? clear() ?? Object.assign(process.env, { AI_MODE: "live", GROQ_API_KEY: "test-secret", AI_RPM: "30", AI_TIMEOUT_MS: "1000" }, env);
const sse = parts => new Response(new ReadableStream({ start(c) { for (const p of parts) c.enqueue(typeof p === "string" ? new TextEncoder().encode(p) : p); c.close(); } }));
const ok = 'data: {"choices":[{"delta":{"content":"hi","reasoning":"hidden"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
let n = 0; const ask = () => ({ messages: [user("q" + n++)] });

test("mock mode needs no key or network", async () => {
  process.env.AI_MODE = "mock"; globalThis.fetch = () => assert.fail("no network");
  const res = await call(ask()); assert.equal(res.headers.get("x-ai-mode"), "mock"); assert.match(await res.text(), /Demonstration/);
});
test("rejects bad requests and overrides before the provider", async () => {
  live(); globalThis.fetch = () => assert.fail("no network");
  for (const body of [{}, { messages: [] }, { messages: [{ role: "system", content: "x" }] }, { ...ask(), model: "x" }, { messages: [user("a".repeat(4001))] }, { ...ask(), stage: 9 }])
    assert.equal((await call(body)).status, 400);
  assert.equal((await call(ask(), undefined, "evil.example")).status, 403);
});
test("missing key is an error, never a mock reply", async () => {
  live({ GROQ_API_KEY: "" }); const res = await call(ask());
  assert.equal(res.status, 500); assert.equal((await res.json()).code, "config");
});
test("parses split chunks, hides reasoning and key", async () => {
  live(); const bytes = new TextEncoder().encode(ok.replace('"hi"', '"হাই"'));
  globalThis.fetch = async () => sse([...bytes].map(b => Uint8Array.of(b)));
  const out = await (await call(ask())).text();
  assert.match(out, /হাই/); assert.match(out, /"done"/); assert.doesNotMatch(out, /hidden|test-secret/);
});
test("incomplete stream is reported", async () => {
  live(); globalThis.fetch = async () => sse(['data: {"choices":[{"delta":{"content":"a"}}]}\n\n']);
  assert.match(await (await call(ask())).text(), /"code":"incomplete"/);
});
test("provider errors are sanitised and not retried", async () => {
  live();
  for (const [status, expected, code] of [[401, 502, "auth"], [429, 429, "rate_limit"], [500, 503, "unavailable"]]) {
    live(); let calls = 0; globalThis.fetch = async () => { calls++; return new Response("secret detail", { status, headers: { "retry-after": "7" } }); };
    const res = await call(ask()), text = await res.text();
    assert.equal(res.status, expected); assert.match(text, new RegExp(code)); assert.doesNotMatch(text, /secret detail/); assert.equal(calls, 1);
    if (status === 429) assert.equal(res.headers.get("retry-after"), "7");
  }
});
const hang = seen => async (_, { signal }) => { seen.signal = signal; return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))); };
test("timeout", async () => {
  live({ AI_TIMEOUT_MS: "20" }); const keep = setTimeout(() => {}, 500);
  globalThis.fetch = hang({}); assert.equal((await call(ask())).status, 504); clearTimeout(keep);
});
test("duplicates are blocked and client abort reaches the provider", async () => {
  live(); const seen = {}, control = new AbortController(), body = ask(); globalThis.fetch = hang(seen);
  const first = call(body, control.signal); await new Promise(r => setTimeout(r, 10));
  assert.equal((await call(body)).status, 409);
  control.abort(); await first; assert.equal(seen.signal.aborted, true);
});
test("context and output are bounded; newest turns kept", async () => {
  live({ AI_MAX_INPUT_TOKENS: "1000", AI_MAX_OUTPUT_TOKENS: "99999" }); let sent;
  globalThis.fetch = async (_, init) => { sent = JSON.parse(init.body); return sse([ok]); };
  await (await call({ messages: [user("old".repeat(1300)), { role: "assistant", content: "a" }, user("new")] })).text();
  assert.deepEqual(sent.messages.map(m => m.role), ["system", "user"]); assert.equal(sent.max_completion_tokens, 3000);
});
const delta = (content, finish) => `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: finish ?? null }] })}\n\n`;
const events = async parts => {
  live(); globalThis.fetch = async () => sse(parts);
  return (await (await call(ask())).text()).trim().split("\n").map(JSON.parse);
};
test("exactly one terminal event for every stream shape", async () => {
  const end = "data: [DONE]\n\n", start = delta("a");
  for (const [tail, code] of [[[delta("", "stop"), 'data: {"error":{}}\n\n'], "provider"], [[delta("", "stop"), delta("late")], "malformed"],
    [["data: {oops\n\n"], "malformed"], [["data: null\n\n"], "malformed"], [[end], "incomplete"], [[delta("", "content_filter"), end], "provider"],
    [[delta("", "stop"), end, delta("late"), 'data: {"error":{}}\n\n'], undefined], [[delta("", "stop")], undefined]]) {
    const list = await events([start, ...tail]);
    assert.equal(list.filter(e => e.type !== "delta").length, 1);
    assert.equal(list.at(-1).code, code); assert.equal(list.at(-1).type, code ? "error" : "done");
    assert.doesNotMatch(JSON.stringify(list), /late/);
  }
});
test("empty and truncated responses are identified", async () => {
  assert.equal((await events([delta("", "stop")]))[0].code, "empty");
  assert.equal((await events([delta("part", "length")])).at(-1).truncated, true);
});
test("request and token quotas block before the provider", async () => {
  for (const [env, first, second] of [[{ AI_RPM: "1" }, 0, 1000], [{ AI_RPD: "1" }, 0, 120_000], [{ AI_TPM: "1000" }, 600, 1000], [{ AI_TPD: "1000", AI_TPM: "1000" }, 600, 120_000]]) {
    live({ AI_RPD: "80", AI_TPM: "8000", AI_TPD: "150000", ...env });
    quota.reserve(first || 10, 1_000_000);
    assert.throws(() => quota.reserve(first || 10, 1_000_000 + second), { code: "rate_limit" });
    assert.doesNotThrow(() => quota.reserve(first || 10, 1_000_000 + 86_400_000));
  }
  live({ AI_TPM: "1000" }); globalThis.fetch = () => assert.fail("no network");
  assert.equal((await call(ask())).status, 413);
  for (const k of ["AI_RPD", "AI_TPM", "AI_TPD"]) delete process.env[k];
});
const open = seen => async (_, { signal }) => { seen.signal = signal; return new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(delta("a"))); } })); };
test("mid-stream cancel aborts upstream and cleanup spares a newer duplicate", async () => {
  live(); const one = {}, two = {}, body = ask();
  globalThis.fetch = open(one); const reader = (await call(body)).body.getReader(); await reader.read();
  const cancelled = reader.cancel(); assert.equal(one.signal.aborted, true);
  globalThis.fetch = open(two); const second = await call(body); await cancelled; await new Promise(r => setTimeout(r, 10));
  assert.equal(second.status, 200); assert.equal((await call(body)).status, 409);
  await second.body.cancel(); assert.equal(two.signal.aborted, true);
});
test("mid-stream request abort ends with one error", async () => {
  live(); const control = new AbortController(); globalThis.fetch = open({});
  const res = await call(ask(), control.signal); control.abort();
  assert.equal((await res.text()).match(/"type":"error"/g).length, 1);
});
test("concurrency, origin and body size limits", async () => {
  live({ AI_MAX_CONCURRENT: "1" }); globalThis.fetch = open({});
  const first = await call(ask()); assert.equal((await call(ask())).status, 429); await first.body.cancel();
  delete process.env.AI_MAX_CONCURRENT;
  const post = (headers, body) => POST(new Request("http://localhost:3000/api/chat", { method: "POST", headers: { host: "localhost:3000", "content-type": "application/json", ...headers }, body }));
  assert.equal((await post({ origin: "https://evil.example" }, "{}")).status, 403);
  assert.equal((await post({ origin: "http://localhost:4000" }, "{}")).status, 403);
  assert.equal((await post({}, "x".repeat(100_001))).status, 413);
});
