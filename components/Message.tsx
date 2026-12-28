import { citable, checkCitations, linkCitations, validSources } from "@/lib/evidence";
import remarkBr from "@/lib/remark-br";
import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { Copy, RotateCcw } from "lucide-react";
import type { Msg } from "@/lib/mock";
export default function Message({ m, onRetry, streaming, disabled }: { m: Msg; onRetry?: () => void; streaming?: boolean; disabled?: boolean }) {
  const [status, setStatus] = useState("Copy");
  if (m.role === "user") return <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-md bg-shade px-4 py-3 font-serif text-lg">{m.text}</div>;
  const copy = () => navigator.clipboard.writeText(m.text).then(() => setStatus("Copied"), () => setStatus("Copy failed"));
  const sources = validSources(m.sources) ? m.sources : undefined;
  const evidence = m.sources !== undefined;
  const check = sources && !streaming ? checkCitations(m.text, sources) : undefined;
  const urls = new Set(sources?.filter(citable).map(s => s.paper.url?.replace(/\(/g, "%28").replace(/\)/g, "%29")));
  return (
    <article aria-label="Assistant response" role={m.error ? "alert" : undefined}>
      <div className="prose"><Markdown remarkPlugins={[remarkGfm, remarkMath, remarkBr]} rehypePlugins={[rehypeKatex]} components={{ img: () => null,
        ...(evidence && { a: ({ href, children }) => (urls.has(href) ? <a className="underline" href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>) }) }}>{sources ? linkCitations(m.text, sources) : m.text}</Markdown></div>
      {m.notice && <p className="my-2 border-l-2 border-ink pl-3 text-sm">{m.notice}</p>}
      {m.mock && <p className="text-xs text-muted">Mock response</p>}
      {evidence && !sources && !streaming && <p role="alert" className="text-sm font-semibold">The saved source list is damaged, so no citation can be trusted.</p>}
      {sources && <section aria-label="Selected sources" className="my-2 border-t border-line pt-2 text-sm">
        {check && check.unknown.length + check.strayDois.length > 0 && <p role="alert" className="font-semibold">Unsupported citation: {[...check.unknown, ...check.strayDois].join(", ")}. Do not rely on it.</p>}
        {check && !check.cited.length && <p role="alert">This answer cites none of the selected sources.</p>}
        <ul>{sources.map(s => <li key={s.id}>[{s.id}] {s.paper.url?.startsWith("https://") ? <a className="underline" href={s.paper.url} target="_blank" rel="noopener noreferrer">{s.paper.title ?? "Untitled"}</a> : s.paper.title ?? "Untitled"} ({s.paper.year ?? "year unknown"}) · {s.coverage === "retracted" ? <strong>RETRACTED or withdrawn: not used as evidence</strong> : s.coverage}{s.coverage === "related version only" && ` (you selected ${s.requested ?? "another record"}; not used)`}
          {s.paper.notices.length > 0 && <strong> · Notice: {s.paper.notices.join(", ")}</strong>}{s.paper.conflicts.length > 0 && " · metadata conflicts"}</li>)}</ul>
        <p className="text-muted">Based on abstracts and metadata, not full text. A citation that resolves to a record does not show that the record supports the claim.</p></section>}
      <div className="flex gap-1 text-muted">
        {!streaming && m.text && <button className="btn" onClick={copy}><Copy size={15} />{status}</button>}
        {onRetry && <button className="btn" disabled={disabled} onClick={onRetry}><RotateCcw size={15} />{m.error ? "Try again" : "Regenerate"}</button>}
      </div>
    </article>
  );
}
