import { doiUrl, normalizeDoi, type Paper } from "./literature";
const COVERAGE = ["abstract", "no abstract", "metadata only", "related version only", "retracted"] as const;
export type Coverage = (typeof COVERAGE)[number];
export type Source = { id: string; paper: Paper; coverage: Coverage; requested?: string };
export const isRetracted = (p: Pick<Paper, "notices" | "title">) => p.notices.some(n => /retract|withdr|remov/i.test(n)) || /^\W*(retracted|withdrawn)\b/i.test(p.title ?? "");
export const citable = (s: Source) => s.coverage !== "retracted" && s.coverage !== "related version only";
export const MAX_SOURCES = 3;
export const sourceRef = (p: Paper) => p.doi ?? p.url?.match(/^https:\/\/openalex\.org\/(W\d+)$/)?.[1] ?? null;
const optional = (v: unknown) => v === null || typeof v === "string";
const strings = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === "string");
function validPaper(p: any) {
  if (!p || ![p.title, p.venue, p.doi, p.type, p.publisher, p.url].every(optional) || !strings(p.authors) || !strings(p.notices) || !strings(p.conflicts)) return false;
  if (!(p.year === null || Number.isInteger(p.year)) || typeof p.retrievedAt !== "string") return false;
  if (!strings(p.providers) || !p.providers.length || !p.providers.every((x: string) => x === "Crossref" || x === "OpenAlex")) return false;
  if (p.doi !== null) return normalizeDoi(p.doi) === p.doi && p.url === doiUrl(p.doi);
  return p.url === null || /^https:\/\/openalex\.org\/W\d+$/.test(p.url);
}
// Identifiers must be exactly S1, S2, S3 in order.
export const validSources = (v: unknown): v is Source[] => Array.isArray(v) && v.length > 0 && v.length <= MAX_SOURCES &&
  v.every((s, i) => s?.id === `S${i + 1}` && COVERAGE.includes(s.coverage) && (s.requested === undefined || typeof s.requested === "string") && validPaper(s.paper));
const CITE = /\[(S\d+(?:\s*[,;]\s*S\d+)*)\]/g;
export function checkCitations(text: string, sources: Source[]) {
  const known = new Set(sources.filter(citable).map(s => s.id)), used = new Set([...text.matchAll(CITE)].flatMap(m => m[1].match(/S\d+/g)!));
  const dois = sources.map(s => s.paper.doi).filter(Boolean);
  return { cited: [...used].filter(i => known.has(i)), unknown: [...used].filter(i => !known.has(i)),
    strayDois: (text.match(/10\.\d{4,9}\/[^\s\])>"]+/g) ?? []).map(d => d.replace(/[.,;:]+$/, "").toLowerCase()).filter(d => !dois.includes(d)) };
}
export const linkCitations = (text: string, sources: Source[]) => text.replace(CITE, (_, ids: string) => ids.match(/S\d+/g)!.map(id => {
  const source = sources.find(s => s.id === id);
  if (!source) return `**[${id}: unknown source]**`;
  if (!citable(source)) return `**[${id}: not usable as evidence]**`;
  const url = source.paper.url;
  return url ? `[\\[${id}\\]](${url.replace(/\(/g, "%28").replace(/\)/g, "%29")})` : `[${id}]`;
}).join(" "));
