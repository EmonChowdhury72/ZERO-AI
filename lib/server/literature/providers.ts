import "server-only";
import { dedupe, doiUrl, normalizeDoi, type Paper } from "../../literature";
import { AIError } from "../ai/provider";
export type Query = { q: string; from?: number; to?: number; oa: boolean; sort: "relevance" | "date" | "citations"; page: number };
export type Provider = { name: string; search(q: Query, signal: AbortSignal): Promise<Paper[]>; lookup(doi: string, signal: AbortSignal): Promise<Paper | null> };
const cache = new Map<string, { at: number; data: unknown }>();
let calls: Record<string, number[]> = {}, until: Record<string, number> = {}, daily = { day: "", used: 0 };
let queue: Promise<unknown> = Promise.resolve(), lastCrossref = 0;
export function reset() { cache.clear(); calls = {}; until = {}; daily = { day: "", used: 0 }; lastCrossref = 0; }
const dailyLimit = () => Math.min(Math.floor(Number(process.env.OPENALEX_DAILY_LIMIT)) > 0 ? Math.floor(Number(process.env.OPENALEX_DAILY_LIMIT)) : 100, 500);
const today = () => new Date().toISOString().slice(0, 10);
export function openAlexState() {
  if (!process.env.OPENALEX_API_KEY) return { available: false, reason: "Needs an OpenAlex API key on the server." };
  if ((until.OpenAlex ?? 0) > Date.now()) return { available: false, reason: "OpenAlex is cooling down after a limit." };
  if (daily.day === today() && daily.used >= dailyLimit()) return { available: false, reason: "The local daily OpenAlex limit is used up (resets at 00:00 UTC)." };
  return { available: true, reason: "" };
}
const limited = (name: string, seconds: number) => new AIError("rate_limit", 429, `${name} limit reached. Please wait.`, Math.max(1, Math.ceil(seconds)));
const malformed = (name: string) => new AIError("malformed", 502, `${name} sent an invalid response.`);
// Returns undefined only for a real 404.
async function request(name: string, url: URL, signal: AbortSignal, headers: Record<string, string>, valid: (d: any) => boolean): Promise<any> {
  signal.throwIfAborted();
  const hit = cache.get(url.href), now = Date.now();
  if (hit && now - hit.at < 600_000) return hit.data;
  calls[name] = (calls[name] ?? []).filter(t => now - t < 60_000);
  if ((until[name] ?? 0) > now) throw limited(name, (until[name] - now) / 1000);
  if (calls[name].length >= 20) throw limited(name, (calls[name][0] + 60_000 - now) / 1000);
  if (name === "OpenAlex") {
    if (daily.day !== today()) daily = { day: today(), used: 0 };
    if (daily.used >= dailyLimit()) throw limited(name, (86_400_000 - (now % 86_400_000)) / 1000);
    daily.used++;
  }
  calls[name].push(now);
  const down = new AIError("unavailable", 503, `${name} is temporarily unavailable.`);
  let data: unknown;
  try {
    const res = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.any([signal, AbortSignal.timeout(Number(process.env.LITERATURE_TIMEOUT_MS) || 10_000)]) });
    if (res.status === 429 || res.status === 409) {
      const header = res.headers.get("retry-after") ?? "";
      const seconds = Number(header) || (Date.parse(header) - now) / 1000 || 60;
      until[name] = now + seconds * 1000;
      throw limited(name, seconds);
    }
    if (res.status !== 404) {
      if (!res.ok) throw down;
      const body = await res.text();
      if (body.length > 3_000_000) throw malformed(name);
      try { data = JSON.parse(body); } catch { throw malformed(name); }
      if (!valid(data)) throw malformed(name);
    }
  } catch (e) { throw e instanceof AIError ? e : down; }
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(url.href, { at: now, data });
  return data;
}
// Crossref: one request at a time, spaced to stay under its published rates.
function get(name: string, url: URL, signal: AbortSignal, valid: (d: any) => boolean, headers: Record<string, string> = {}) {
  if (name !== "Crossref") return request(name, url, signal, headers, valid);
  const run = queue.then(async () => {
    const wait = lastCrossref + (process.env.CROSSREF_MAILTO ? 350 : 1100) - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    signal.throwIfAborted();
    if (!cache.has(url.href)) lastCrossref = Date.now();
    return request(name, url, signal, headers, valid);
  });
  queue = run.catch(() => {});
  return run;
}
const text = (v: unknown) => typeof v === "string" && v.trim()
  ? v.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, 500) : null;
const num = (v: unknown) => (Number.isInteger(v) ? (v as number) : null);
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
function paper(provider: string, f: Partial<Paper>): Paper {
  return { title: null, authors: [], year: null, venue: null, type: null, citations: null, openAccess: null, publisher: null, notices: [], conflicts: [],
    ...f, doi: f.doi ?? null, url: f.doi ? doiUrl(f.doi) : f.url?.startsWith("https://") ? f.url : null, providers: [provider], retrievedAt: new Date().toISOString() };
}
export function fromCrossref(w: any): Paper | null {
  const p = paper("Crossref", { title: text(list(w?.title)[0]), doi: normalizeDoi(String(w?.DOI ?? "")),
    authors: list(w?.author).map(a => text([a?.given, a?.family].filter(Boolean).join(" ") || a?.name)).filter(Boolean) as string[],
    year: num(w?.issued?.["date-parts"]?.[0]?.[0]), venue: text(list(w?.["container-title"])[0]), type: text(w?.type),
    citations: num(w?.["is-referenced-by-count"]), publisher: text(w?.publisher),
    notices: list(w?.["updated-by"]).map(u => text(u?.type)).filter(t => t && /retract|correct|withdraw|concern|remov/i.test(t)) as string[] });
  return p.title || p.doi ? p : null;
}
export function fromOpenAlex(w: any): Paper | null {
  const p = paper("OpenAlex", { title: text(w?.display_name), doi: normalizeDoi(String(w?.doi ?? "")),
    authors: list(w?.authorships).map(a => text(a?.author?.display_name)).filter(Boolean) as string[], year: num(w?.publication_year),
    venue: text(w?.primary_location?.source?.display_name), publisher: text(w?.primary_location?.source?.host_organization_name),
    type: text(w?.type), citations: num(w?.cited_by_count), openAccess: typeof w?.open_access?.is_oa === "boolean" ? w.open_access.is_oa : null,
    url: text(w?.id) ?? undefined, notices: w?.is_retracted === true ? ["retraction"] : [] });
  return p.title || p.doi ? p : null;
}
const clean = (name: string, items: any[], map: (w: any) => Paper | null) => {
  const found = items.map(map).filter(p => p !== null);
  if (items.length && !found.length) throw malformed(name);
  return dedupe(found);
};
const crossrefUrl = (path: string) => {
  const url = new URL(`https://api.crossref.org/works${path}`);
  if (process.env.CROSSREF_MAILTO) url.searchParams.set("mailto", process.env.CROSSREF_MAILTO);
  return url;
};
export const crossref: Provider = {
  name: "Crossref",
  async search(q, signal) {
    const url = crossrefUrl("");
    const filter = [q.from && `from-pub-date:${q.from}`, q.to && `until-pub-date:${q.to}`].filter(Boolean).join(",");
    const params = { "query.bibliographic": q.q, rows: "10", offset: String((q.page - 1) * 10), order: "desc", filter,
      sort: q.sort === "date" ? "published" : q.sort === "citations" ? "is-referenced-by-count" : "relevance" };
    for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
    const data = await get("Crossref", url, signal, d => Array.isArray(d?.message?.items));
    if (!data) throw malformed("Crossref");
    return clean("Crossref", data.message.items, fromCrossref);
  },
  async lookup(doi, signal) {
    const data = await get("Crossref", crossrefUrl(`/${encodeURIComponent(doi)}`), signal, d => normalizeDoi(String(d?.message?.DOI ?? "")) !== null);
    return data ? fromCrossref(data.message) : null;
  },
};
const openAlexGet = async (url: URL, signal: AbortSignal) => {
  const data = await get("OpenAlex", url, signal, d => Array.isArray(d?.results), { authorization: `Bearer ${process.env.OPENALEX_API_KEY}` });
  if (!data) throw malformed("OpenAlex");
  return data.results as any[];
};
export const openalex: Provider = {
  name: "OpenAlex",
  async search(q, signal) {
    const url = new URL("https://api.openalex.org/works");
    const filter = [q.from && q.to ? `publication_year:${q.from}-${q.to}` : q.from ? `publication_year:>${q.from - 1}` : q.to ? `publication_year:<${q.to + 1}` : "", q.oa && "open_access.is_oa:true"].filter(Boolean).join(",");
    const params = { search: q.q, per_page: "10", page: String(q.page), filter, sort: q.sort === "date" ? "publication_date:desc" : q.sort === "citations" ? "cited_by_count:desc" : "" };
    for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
    return clean("OpenAlex", await openAlexGet(url, signal), fromOpenAlex);
  },
  async lookup(doi, signal) {
    // The doi filter also matches a work's other DOIs (for example its preprint).
    // Commas and pipes are filter operators, so such DOIs cannot be queried this way.
    if (/[,|]/.test(doi)) throw new AIError("unavailable", 503, "OpenAlex cannot search this DOI.");
    const url = new URL("https://api.openalex.org/works");
    url.searchParams.set("filter", `doi:${doi}`);
    const found = clean("OpenAlex", await openAlexGet(url, signal), fromOpenAlex);
    return found.find(p => p.doi === doi) ?? found[0] ?? null;
  },
};

export async function openAlexWork(ref: string, signal: AbortSignal) {
  if (!process.env.OPENALEX_API_KEY) return null;
  const url = new URL(`https://api.openalex.org/works/${ref.startsWith("W") ? ref : `doi:${encodeURIComponent(ref)}`}`);
  const data = await get("OpenAlex", url, signal, d => typeof d?.id === "string", { authorization: `Bearer ${process.env.OPENALEX_API_KEY}` });
  if (!data) return null;
  const { rebuildAbstract } = await import("./evidence");
  return { id: data.id as string, paper: fromOpenAlex(data), abstract: rebuildAbstract(data.abstract_inverted_index) };
}
