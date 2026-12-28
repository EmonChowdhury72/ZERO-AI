import { useState } from "react";
import { bibtex, citation, ris, type Paper } from "@/lib/literature";
const download = (name: string, body: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
export default function PaperCard({ p }: { p: Paper }) {
  const [copied, setCopied] = useState("Copy citation");
  const missing = "Not supplied";
  return <div className="min-w-0 break-words">
    <h3 className="font-serif text-lg font-semibold">{p.title ?? "Title not supplied"}</h3>
    <p className="font-serif">{p.authors.join(", ") || "Authors not supplied"}</p>
    <p className="text-sm text-muted">Year: {p.year ?? missing} · Venue: {p.venue ?? missing} · Type: {p.type ?? missing} · Publisher: {p.publisher ?? missing} · DOI: {p.doi ?? missing} · Citations: {p.citations ?? missing}{p.citationSource ? ` (${p.citationSource})` : ""} · Open access: {p.openAccess === null ? "Unknown" : p.openAccess ? "Yes" : "No"}</p>
    <p className="text-xs text-muted">Retrieved from {p.providers.join(" and ")} on {p.retrievedAt.slice(0, 10)}</p>
    {p.filled?.length ? <p className="text-xs text-muted">Filled in: {p.filled.join(", ")}</p> : null}
    {p.notices.length > 0 && <p role="alert" className="border-l-2 border-ink pl-2 text-sm font-semibold">Publisher notice reported: {p.notices.join(", ")}</p>}
    {p.conflicts.map(c => <p key={c} className="text-sm">Metadata differs: {c}</p>)}
    <div className="flex flex-wrap items-center gap-1">
      {p.url?.startsWith("https://") && <a className="btn underline" href={p.url} target="_blank" rel="noopener noreferrer">Open source</a>}
      <button className="btn" onClick={() => navigator.clipboard.writeText(citation(p)).then(() => setCopied("Copied"), () => setCopied("Copy failed"))}>{copied}</button>
      <button className="btn" onClick={() => download("reference.bib", bibtex(p))}>BibTeX</button>
      <button className="btn" onClick={() => download("reference.ris", ris(p))}>RIS</button>
    </div>
  </div>;
}
