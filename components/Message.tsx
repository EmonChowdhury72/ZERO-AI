import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { Copy, RotateCcw } from "lucide-react";
import type { Msg } from "@/lib/mock";
export default function Message({ m, onRetry }: { m: Msg; onRetry?: () => void }) {
  const [status, setStatus] = useState("Copy");
  if (m.role === "user") return <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-md bg-shade px-4 py-3 font-serif text-lg">{m.text}</div>;
  const copy = () => navigator.clipboard.writeText(m.text).then(() => setStatus("Copied"), () => setStatus("Copy failed"));
  return (
    <article aria-label="Assistant response" role={m.error ? "alert" : undefined}>
      <div className="prose"><Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{m.text}</Markdown></div>
      {/* Citation slot: filled only with verified sources in a later phase */}
      {m.sources?.length ? <ol className="text-sm">{m.sources.map(s => <li key={s.url}><a href={s.url}>{s.title}</a></li>)}</ol> : null}
      <div className="flex gap-1 text-muted">
        {!m.error && <button className="btn" onClick={copy}><Copy size={15} />{status}</button>}
        {onRetry && <button className="btn" onClick={onRetry}><RotateCcw size={15} />{m.error ? "Try again" : "Regenerate"}</button>}
      </div>
    </article>
  );
}
