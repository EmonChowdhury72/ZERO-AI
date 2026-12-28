export type Paper = { title: string | null; authors: string[]; year: number | null; venue: string | null; doi: string | null; type: string | null;
  citations: number | null; openAccess: boolean | null; publisher: string | null; url: string | null; providers: string[]; retrievedAt: string;
  notices: string[]; conflicts: string[]; filled?: string[]; citationSource?: string };
export const normalizeDoi = (input: string) => {
  const d = input.trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, "").toLowerCase();
  return /^10\.\d{4,9}\/\S+$/.test(d) && d.length <= 200 ? d : null;
};
export const doiUrl = (doi: string) => `https://doi.org/${encodeURIComponent(doi).replace(/%2F/g, "/")}`;
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
export function paperKey(p: Paper) {
  if (p.doi) return p.doi;
  // Without a DOI, match only when title, year, venue and first author are all present.
  return p.title && p.year && p.venue && p.authors[0] ? [plain(p.title), p.year, plain(p.venue), plain(p.authors[0])].join("|") : null;
}
const surnames = (a: string[]) => a.map(n => plain(n).split(" ").pop()).sort().join();
export function dedupe(list: Paper[]) {
  const seen = new Map<string, Paper>(), out: Paper[] = [];
  for (const p of list) {
    const key = paperKey(p), first = key ? seen.get(key) : undefined;
    if (!first) {
      const copy: Paper = { ...p, citationSource: p.citationSource ?? (p.citations === null ? undefined : p.providers[0]) };
      out.push(copy); if (key) seen.set(key, copy); continue;
    }
    const from = p.providers[0], target = first as unknown as Record<string, unknown>;
    for (const f of ["title", "authors", "year", "venue", "doi", "type", "publisher", "url", "citations", "openAccess"] as const) {
      const have = first[f], next = p[f];
      if (next === null || (Array.isArray(next) && !next.length)) continue;
      if (have === null || (Array.isArray(have) && !have.length)) {
        target[f] = next; first.filled = [...(first.filled ?? []), `${f} from ${from}`];
        if (f === "citations") first.citationSource = from;
      } else if (f !== "url" && f !== "type" && f !== "doi") {
        const same = Array.isArray(have) ? surnames(have) === surnames(next as string[]) : plain(String(have)) === plain(String(next));
        if (!same) first.conflicts = [...new Set([...first.conflicts, `${from} reports ${f}: ${Array.isArray(next) ? next.join(", ") : next}`])];
      }
    }
    first.providers = [...new Set([...first.providers, ...p.providers])];
    first.notices = [...new Set([...first.notices, ...p.notices])];
  }
  return out;
}
const line = (s: string) => s.replace(/\s+/g, " ").trim();
export const citation = (p: Paper) => [p.authors.join(", "), p.year && `(${p.year})`, p.title ?? "[Title not supplied]", p.venue, p.doi ? doiUrl(p.doi) : p.url]
  .filter(Boolean).map(x => line(String(x)).replace(/\.$/, "")).join(". ");
// FNV-1a: a short, stable identifier for citation keys.
const hash = (s: string) => { let h = 0x811c9dc5; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193); return (h >>> 0).toString(16).padStart(8, "0"); };
export const citeKey = (p: Paper) => `zero_${p.year ?? "nd"}_${hash(p.doi?.toLowerCase() ?? JSON.stringify([p.title, p.authors, p.year, p.venue, p.publisher, p.type, p.url]))}`;
const TEX: Record<string, string> = { "\\": "\\textbackslash{}", "{": "\\textbraceleft{}", "}": "\\textbraceright{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" };
const tex = (s: string) => line(s).replace(/[\\{}~^&%$#_]/g, c => TEX[c] ?? `\\${c}`);
export function bibtex(p: Paper) {
  const article = p.type?.includes("article");
  const fields = { author: p.authors.map(a => (/ and /i.test(a) ? `{${tex(a)}}` : tex(a))).join(" and "), title: p.title && tex(p.title),
    year: p.year, journal: article && p.venue ? tex(p.venue) : null, howpublished: !article && p.venue ? tex(p.venue) : null,
    publisher: p.publisher && tex(p.publisher), doi: p.doi?.replace(/[{}\\\s]/g, encodeURIComponent), url: p.url?.replace(/[{}\\\s]/g, encodeURIComponent) };
  return `@${article ? "article" : "misc"}{${citeKey(p)},\n${Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(",\n")}\n}\n`;
}
export function ris(p: Paper) {
  const rows: [string, unknown][] = [["TY", p.type?.includes("article") ? "JOUR" : "GEN"], ...p.authors.map(a => ["AU", a] as [string, string]),
    ["TI", p.title], ["PY", p.year], ["T2", p.venue], ["PB", p.publisher], ["DO", p.doi], ["UR", p.url]];
  return rows.filter(([, v]) => v).map(([k, v]) => `${k}  - ${line(String(v))}`).join("\r\n") + "\r\nER  - \r\n";
}
// Each new request cancels the previous one, so stale results can be ignored.
export function latest() {
  let current: AbortController | undefined;
  return { start() { current?.abort(); current = new AbortController(); return current.signal; }, stop() { current?.abort(); } };
}
