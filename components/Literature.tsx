import { useEffect, useState } from "react";
import { latest, normalizeDoi, paperKey, type Paper } from "@/lib/literature";
import { sourceRef } from "@/lib/evidence";
import PaperCard from "./PaperCard";
const field = "rounded border border-muted bg-white p-2";
export default function Literature({ saved, onSave, onUse }: { saved: (string | null)[]; onSave(p: Paper): void; onUse(p: Paper): void }) {
  const [records, setRecords] = useState<Paper[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const [control] = useState(latest);
  const [oa, setOa] = useState({ available: false, reason: "Checking open-access filter availability." });
  const check = () => { fetch("/api/literature?capabilities=1", { cache: "no-store" }).then(r => r.json()).then(d => setOa(d.openAccess)).catch(() => setOa({ available: false, reason: "Availability could not be checked." })); };
  useEffect(() => { check(); return () => control.stop(); }, []);
  const run = async (p: URLSearchParams) => {
    const signal = control.start();
    setBusy(true); setStatus("Searching…"); setRecords([]); setParams(p);
    try {
      const res = await fetch(`/api/literature?${p}`, { signal }), data = await res.json();
      if (signal.aborted) return;
      if (!res.ok) setStatus(`${data.message}${data.retryAfter ? ` Try again in ${data.retryAfter}s.` : ""}`);
      else {
        setRecords(data.status === "related" ? data.related : data.records);
        const each = data.providers?.map((x: { name: string; outcome: string }) => `${x.name}: ${x.outcome.replace("_", " ")}`).join("; ");
        const summary: Record<string, string> = { found: "Matching bibliographic record found.",
          related: "No exact match. A related version under a different DOI is shown below.",
          not_found: "Record not found by the queried provider. The DOI may still be valid.",
          malformed: "A provider sent an invalid response, so this DOI could not be checked.",
          unavailable: "Verification temporarily unavailable." };
        setStatus(data.status ? `${summary[data.status]} (${each})`
          : data.records.length ? `${data.records.length} records from ${data.provider}. ${data.notice ?? ""}` : "No records matched.");
      }
    } catch { if (!signal.aborted) setStatus("Could not reach the search service."); }
    if (!signal.aborted) { setBusy(false); check(); }
  };
  const page = Number(params?.get("page") ?? 1);
  return <>
    <form className="mb-3 flex flex-wrap gap-2" onSubmit={e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget), q = String(f.get("q")).trim(), doi = normalizeDoi(q);
      const p = new URLSearchParams(doi ? { doi } : { q, page: "1", sort: String(f.get("sort")) });
      if (!doi) for (const k of ["from", "to", "oa"]) { const v = f.get(k); if (v) p.set(k, String(v)); }
      run(p);
    }}>
      <input name="q" required minLength={2} maxLength={300} aria-label="Topic, keywords, title or DOI" placeholder="Topic, keywords, title or DOI" className={`${field} w-full`} />
      <input name="from" inputMode="numeric" aria-label="From year" placeholder="From year" className={`${field} w-28`} />
      <input name="to" inputMode="numeric" aria-label="To year" placeholder="To year" className={`${field} w-28`} />
      <select name="sort" aria-label="Sort by" className={field}><option value="relevance">Relevance</option><option value="date">Newest</option><option value="citations">Most cited</option></select>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="oa" value="1" disabled={!oa.available} aria-describedby="oa-note" />Open access</label>
      {!oa.available && <span id="oa-note" className="w-full text-xs text-muted">Open-access filter unavailable. {oa.reason}</span>}
      <button className="btn border border-line" disabled={busy}>Search</button>
      {busy && <button type="button" className="btn" onClick={() => { control.stop(); setBusy(false); setStatus("Search cancelled."); }}>Cancel</button>}
    </form>
    <p className="text-xs text-muted">Your search text is sent to Crossref or OpenAlex. Do not enter confidential material. Records are metadata only; ZERO AI has not read these works.</p>
    <p role="status" className="my-3 font-serif">{status}</p>
    <ul>{records.map((p, i) => <li key={i} className="border-t border-line py-3"><PaperCard p={p} />
      <button className="btn border border-line" disabled={saved.includes(paperKey(p)) && paperKey(p) !== null} onClick={() => onSave(p)}>{paperKey(p) && saved.includes(paperKey(p)) ? "Saved" : "Save to Library"}</button>
      {sourceRef(p) && <button className="btn" onClick={() => onUse(p)}>Use as evidence</button>}</li>)}</ul>
    {params?.has("q") && !busy && <div className="flex items-center gap-2">
      {[-1, 1].map(step => <button key={step} className="btn" disabled={step < 0 ? page <= 1 : page >= 5 || !records.length}
        onClick={() => { const p = new URLSearchParams(params); p.set("page", String(page + step)); run(p); }}>{step < 0 ? "Previous" : "Next"}</button>)}
      <span className="text-sm text-muted">Page {page}</span></div>}
  </>;
}
