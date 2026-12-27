import { canSubmit, MAX_MESSAGE } from "@/lib/ai";
import { useLayoutEffect, useRef } from "react";
import { ArrowUp, Paperclip, Square, X } from "lucide-react";
type P = { value: string; file: string; busy: boolean; placeholder: string; onChange(v: string): void; onFile(n: string): void; onSubmit(): void; onStop(): void; enterSends: boolean; cooldown: number; inputRef: React.RefObject<HTMLTextAreaElement | null> };
export default function Composer(p: P) {
  const picker = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => { const t = box.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 200)}px`; } }, [p.value]);
  const length = p.value.trim().length, long = length > MAX_MESSAGE;
  const blocked = !canSubmit(p.value, p.busy, p.cooldown);
  return (
    <form className="w-full rounded-md border border-muted bg-white p-2" onSubmit={e => { e.preventDefault(); if (!blocked) p.onSubmit(); }}>
      <textarea ref={t => { box.current = t; p.inputRef.current = t; }} rows={1} value={p.value} aria-label="Research message" aria-invalid={long} aria-describedby="composer-help" placeholder={p.placeholder}
        className="w-full resize-none bg-transparent p-2 font-serif text-lg" onChange={e => p.onChange(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && p.enterSends && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center">
          <input ref={picker} type="file" hidden onChange={e => { p.onFile(e.target.files?.[0]?.name ?? ""); e.target.value = ""; }} />
          <button type="button" className="btn" aria-label="Attach document" onClick={() => picker.current?.click()}><Paperclip size={18} /></button>
          {p.file && <button type="button" className="btn min-w-0" aria-label={`Remove ${p.file}`} onClick={() => p.onFile("")}><span className="truncate">{p.file} (not sent or analysed)</span><X size={14} /></button>}
        </div>
        {p.busy ? <button type="button" className="btn" onClick={p.onStop}><Square size={14} />Stop</button> :
        <button className="rounded bg-ink p-2 text-paper" aria-label="Submit" disabled={blocked}><ArrowUp size={18} /></button>}
      </div>
      <div id="composer-help" className="px-2 text-right text-xs text-muted">
        <span>{length.toLocaleString("en-US")} / 4,000 characters</span>
        {p.cooldown > 0 && <span className="block">Sending paused: {p.cooldown}s remaining</span>}
        <span role="status" className="block text-ink">{long ? "Message is too long. Shorten it to send; your draft is kept." : ""}</span>
        <span role="status" className="sr-only">{p.cooldown > 0 ? "Sending is paused because of a request limit." : ""}</span>
      </div>
    </form>
  );
}
