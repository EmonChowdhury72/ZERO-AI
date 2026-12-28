import { dedupe, normalizeDoi } from "../../../lib/literature";
import { AIError } from "../../../lib/server/ai/provider";
import { guard } from "../../../lib/server/guard";
import { crossref, openalex, openAlexState, type Query } from "../../../lib/server/literature/providers";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const bad = (m: string) => new AIError("invalid_request", 400, m);

export async function GET(request: Request) {
  try {
    guard(request);
    const p = new URL(request.url).searchParams, signal = request.signal;
    if (p.has("capabilities")) return Response.json({ openAccess: openAlexState() });
    const keyed = Boolean(process.env.OPENALEX_API_KEY);
    const rawDoi = p.get("doi");
    if (rawDoi !== null) {
      const doi = normalizeDoi(rawDoi);
      if (!doi) throw bad("That does not look like a DOI.");
      const used = keyed ? [crossref, openalex] : [crossref];
      const results = await Promise.allSettled(used.map(x => x.lookup(doi, signal)));
      const found = results.flatMap(r => (r.status === "fulfilled" && r.value ? [r.value] : []));
      const records = dedupe(found.filter(x => x.doi === doi)), related = dedupe(found.filter(x => x.doi !== doi));
      const providers = results.map((r, i) => ({ name: used[i].name, outcome: r.status === "fulfilled"
        ? (!r.value ? "not_found" : r.value.doi === doi ? "exact" : "related")
        : r.reason?.code === "malformed" ? "malformed" : r.reason?.code === "rate_limit" ? "rate_limited" : "unavailable" }));
      const has = (...o: string[]) => providers.some(x => o.includes(x.outcome));
      const status = records.length ? "found" : related.length ? "related" : has("malformed") ? "malformed" : has("unavailable", "rate_limited") ? "unavailable" : "not_found";
      return Response.json({ status, records, related, providers, partial: has("malformed", "unavailable", "rate_limited") });
    }
    const q = (p.get("q") ?? "").trim(), sort = (p.get("sort") ?? "relevance") as Query["sort"], page = Number(p.get("page") ?? 1), oa = p.get("oa") === "1";
    const year = (name: string) => {
      const v = p.get(name);
      if (!v) return undefined;
      if (!/^(1[5-9]|20)\d\d$/.test(v)) throw bad("Years must have four digits.");
      return Number(v);
    };
    const from = year("from"), to = year("to");
    if (q.length < 2 || q.length > 300) throw bad("Enter 2 to 300 characters.");
    if (!["relevance", "date", "citations"].includes(sort) || !Number.isInteger(page) || page < 1 || page > 5 || (from && to && from > to)) throw bad("Invalid search options.");
    if (oa && !keyed) throw bad("The open-access filter needs an OpenAlex API key.");
    const query: Query = { q, sort, page, oa, from, to };
    let provider = keyed ? openalex : crossref, notice: string | undefined, records;
    try { records = await provider.search(query, signal); }
    catch (e) {
      if (!keyed || oa || signal.aborted) throw e;
      provider = crossref; notice = "OpenAlex was unavailable, so these results come from Crossref.";
      records = await provider.search(query, signal);
    }
    return Response.json({ records, provider: provider.name, notice });
  } catch (e) {
    const error = e instanceof AIError ? e : new AIError("unavailable", 503, "Literature search is temporarily unavailable.");
    return Response.json({ message: error.message, retryAfter: error.retryAfter }, { status: error.status });
  }
}
