import test from "node:test";
import assert from "node:assert/strict";
const { GET } = await import("../app/api/literature/route.ts");
const { fromCrossref, fromOpenAlex, reset } = await import("../lib/server/literature/providers.ts");
const lit = await import("../lib/literature.ts");
const { parse, savePaper, removeProject, empty } = await import("../lib/data.ts");
const work = { DOI: "10.1000/ABC", title: ["A <i>study</i>"], author: [{ given: "A", family: "Khan" }], issued: { "date-parts": [[2020]] }, "container-title": ["J"], type: "journal-article", "updated-by": [{ type: "retraction" }] };
const alex = { doi: "https://doi.org/10.1000/abc", display_name: "A study", publication_year: 2021, open_access: { is_oa: true } };
const get = async (query, key = "") => {
  reset(); process.env.OPENALEX_API_KEY = key;
  await new Promise(r => setImmediate(r));
  const res = await GET(new Request(`http://localhost:3000/api/literature?${query}`, { headers: { host: "localhost:3000" } }));
  return { status: res.status, text: await res.clone().text(), body: await res.json() };
};
test("normalises records and leaves missing fields empty", () => {
  const a = fromCrossref(work), b = fromOpenAlex(alex);
  assert.equal(a.title, "A study"); assert.equal(a.doi, "10.1000/abc"); assert.deepEqual(a.notices, ["retraction"]);
  assert.equal(b.venue, null); assert.equal(b.openAccess, true); assert.equal(fromCrossref({}), null); assert.equal(fromOpenAlex(null), null);
});
test("deduplicates by DOI, reports conflicts, keeps ambiguous records", () => {
  const [merged, ...rest] = lit.dedupe([fromCrossref(work), fromOpenAlex(alex)]);
  assert.equal(rest.length, 0); assert.equal(merged.year, 2020); assert.match(merged.conflicts.join(), /year: 2021/);
  assert.equal(lit.dedupe([fromCrossref({ title: ["x"] }), fromCrossref({ title: ["x"] })]).length, 2);
});
test("DOI lookup distinguishes found, not found and unavailable", async () => {
  for (const [response, status] of [[() => Response.json({ message: work }), "found"], [() => new Response("", { status: 404 }), "not_found"],
    [() => new Response("", { status: 500 }), "unavailable"], [() => Response.json({ message: { ...work, DOI: "10.1000/other" } }), "related"]]) {
    globalThis.fetch = async () => response(); assert.equal((await get("doi=10.1000/abc")).body.status, status);
  }
});
test("rate limits, timeouts and bad input", async () => {
  globalThis.fetch = async () => new Response("", { status: 429, headers: { "retry-after": "9" } });
  const limited = await get("q=test"); assert.equal(limited.status, 429); assert.equal(limited.body.retryAfter, 9);
  process.env.LITERATURE_TIMEOUT_MS = "10"; const keep = setTimeout(() => {}, 500);
  globalThis.fetch = (_, { signal }) => new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason)));
  assert.equal((await get("q=test")).status, 503); clearTimeout(keep); delete process.env.LITERATURE_TIMEOUT_MS;
  globalThis.fetch = () => assert.fail("no network");
  for (const q of ["q=a", "doi=nope", "q=test&page=9", "q=test&from=2022&to=2020", "q=test&oa=1"]) assert.equal((await get(q)).status, 400);
});
test("key stays in the server header and OpenAlex falls back", async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push([url.href, init.headers]); return url.host === "api.openalex.org" ? new Response("secret-key", { status: 500 }) : Response.json({ message: { items: [work] } }); };
  const r = await get("q=test", "secret-key");
  assert.equal(r.body.provider, "Crossref"); assert.doesNotMatch(r.text, /secret-key/);
  assert.equal(seen[0][1].authorization, "Bearer secret-key"); assert.ok(seen.every(([url]) => !url.includes("secret-key")));
});
test("library migration, saving and export", () => {
  assert.equal(parse(JSON.stringify({ library: [{ id: 1, title: "old note" }] })).library[0].title, "old note");
  assert.equal(parse(JSON.stringify({ library: [{ id: 1, title: "t", paper: {} }] })).library[0].paper, undefined);
  const p = fromCrossref({ ...work, title: ["R&D\nER  - x"] }), once = savePaper(empty, p, 5);
  assert.equal(savePaper(once, p, 6).library.length, 1); assert.equal(parse(JSON.stringify(once)).library[0].paper.doi, p.doi);
  assert.equal(removeProject({ ...once, library: [{ ...once.library[0], projectId: 1 }] }, 1).library[0].projectId, undefined);
  assert.match(lit.bibtex(p), /@article[\s\S]*R\\&D/); assert.equal(lit.ris(p).match(/^ER  - /gm).length, 1); assert.doesNotMatch(lit.citation(p), /undefined|null/);
});

const { openAlexState } = await import("../lib/server/literature/providers.ts");
const rich = { ...alex, authorships: [{ author: { display_name: "A Khan" } }], cited_by_count: 7 };
test("merging keeps authors, citations and open access without summing", () => {
  const bare = fromCrossref({ DOI: "10.1000/abc", title: ["A study"] });
  const [m] = lit.dedupe([bare, fromOpenAlex(rich)]);
  assert.deepEqual(m.authors, ["A Khan"]); assert.equal(m.citations, 7); assert.equal(m.citationSource, "OpenAlex"); assert.equal(m.openAccess, true);
  assert.match(m.filled.join(), /authors from OpenAlex/);
  const [n] = lit.dedupe([fromCrossref({ ...work, "is-referenced-by-count": 3 }), fromOpenAlex({ ...rich, authorships: [{ author: { display_name: "B Roy" } }] })]);
  assert.equal(n.citations, 3); assert.match(n.conflicts.join(), /citations: 7/); assert.match(n.conflicts.join(), /authors: B Roy/);
});
const both = (crossrefReply, alexReply) => { globalThis.fetch = async url => (url.host === "api.crossref.org" ? crossrefReply() : alexReply(url)); return get("doi=10.1000/abc", "k"); };
const missing = () => new Response("", { status: 404 }), empty200 = () => Response.json({ results: [] });
test("related versions, malformed responses and negatives are distinct", async () => {
  const related = await both(missing, url => { assert.equal(url.searchParams.get("filter"), "doi:10.1000/abc"); return Response.json({ results: [{ ...alex, doi: "https://doi.org/10.1000/published" }] }); });
  assert.equal(related.body.status, "related"); assert.equal(related.body.records.length, 0);
  for (const invalid of [() => Response.json({}), () => Response.json(null), () => new Response("<html>")]) {
    assert.equal((await both(invalid, empty200)).body.status, "malformed");
    assert.equal((await get("q=test")).status, 502);
  }
  assert.equal((await both(missing, empty200)).body.status, "not_found");
});
test("citation keys are stable and distinct, and LaTeX is neutralised", () => {
  const a = fromCrossref(work), b = fromCrossref({ ...work, DOI: "10.1000/def" });
  assert.equal(lit.citeKey(a), lit.citeKey({ ...a })); assert.notEqual(lit.citeKey(a), lit.citeKey(b));
  assert.notEqual(lit.citeKey({ ...a, doi: null, title: "x" }), lit.citeKey({ ...a, doi: null, title: "y" }));
  const out = lit.bibtex({ ...a, title: "\\input{x} } 50% ^_^" });
  assert.doesNotMatch(out, /\\input|\\\{|\\\}/); assert.match(out, /textbackslash\{\}input/);
  assert.equal(out.split("{").length, out.split("}").length);
});
test("daily limit, availability and year filters", async () => {
  process.env.OPENALEX_DAILY_LIMIT = "1"; const seen = [];
  globalThis.fetch = async url => { seen.push(url); return url.host === "api.openalex.org" ? empty200() : Response.json({ message: { items: [] } }); };
  await get("q=first&from=2020&oa=1", "k");
  assert.equal(seen[0].searchParams.get("filter"), "publication_year:>2019,open_access.is_oa:true");
  assert.equal(openAlexState().available, false);
  const again = await GET(new Request("http://localhost:3000/api/literature?q=second&oa=1", { headers: { host: "localhost:3000" } }));
  assert.equal(again.status, 429); assert.equal(seen.length, 1); delete process.env.OPENALEX_DAILY_LIMIT;
});
test("Crossref runs one request at a time", async () => {
  process.env.CROSSREF_MAILTO = "a@example.org"; let running = 0, peak = 0;
  globalThis.fetch = async () => { peak = Math.max(peak, ++running); await new Promise(r => setTimeout(r, 30)); running--; return Response.json({ message: { items: [] } }); };
  reset(); process.env.OPENALEX_API_KEY = "";
  await Promise.all(["aa", "bb"].map(q => GET(new Request(`http://localhost:3000/api/literature?q=${q}`, { headers: { host: "localhost:3000" } }))));
  assert.equal(peak, 1); delete process.env.CROSSREF_MAILTO;
});
test("a newer search or leaving the screen cancels the older one", () => {
  const c = lit.latest(), first = c.start(), second = c.start();
  assert.equal(first.aborted, true); assert.equal(second.aborted, false); c.stop(); assert.equal(second.aborted, true);
});
