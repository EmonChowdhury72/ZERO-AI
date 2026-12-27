"use client";
import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Menu } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import Composer from "@/components/Composer";
import Message from "@/components/Message";
import Roadmap from "@/components/Roadmap";
import { Chat, Msg, reply, starters } from "@/lib/mock";

export default function Page() {
  const [open, setOpen] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [roadmap, setRoadmap] = useState(false);
  const [view, setView] = useState("Research Assistant");
  const [chats, setChats] = useState<Chat[]>([]);
  const [id, setId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const messages = chats.find(c => c.id === id)?.messages ?? [];

  useEffect(() => {
    const q = window.matchMedia("(max-width: 767px)");
    const sync = () => { setMobile(q.matches); setDrawer(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setDrawer(false); setRoadmap(false); } };
    sync(); q.addEventListener("change", sync); window.addEventListener("keydown", esc);
    return () => { q.removeEventListener("change", sync); window.removeEventListener("keydown", esc); };
  }, []);
  useEffect(() => { end.current?.scrollIntoView(); }, [messages.length, busy]);

  const put = (chat: number, list: Msg[]) => setChats(cs => cs.map(c => (c.id === chat ? { ...c, messages: list } : c)));
  // Mock only. Type "simulate error" to preview the error state.
  const respond = (chat: number, history: Msg[]) => {
    put(chat, history); setBusy(chat);
    const fail = history.at(-1)!.text.toLowerCase() === "simulate error";
    setTimeout(() => {
      put(chat, [...history, { role: "assistant", error: fail, text: fail ? "The demo response failed, as requested. Select Try again, or send a different message." : reply }]);
      setBusy(null);
    }, 900);
  };
  const send = () => {
    const text = draft.trim() + (file ? `\n\nAttached (not read): ${file}` : "");
    const chat = id ?? Date.now();
    if (id === null) { setChats(cs => [{ id: chat, title: draft.trim(), messages: [] }, ...cs]); setId(chat); }
    setDraft(""); setFile("");
    respond(chat, [...messages, { role: "user", text }]);
  };
  const fill = (s: string) => { setView("Research Assistant"); setDraft(s); setTimeout(() => input.current?.focus()); if (window.innerWidth < 1024) setRoadmap(false); };
  const go = (v: string) => { setView(v); setDrawer(false); };
  const composer = <Composer inputRef={input} value={draft} file={file} busy={busy !== null} onChange={setDraft} onFile={setFile} onSubmit={send}
    placeholder={messages.length ? "Ask a follow-up" : "What would you like to research?"} />;

  return (
    <div className="flex h-dvh overflow-hidden">
      {drawer && <button className="fixed inset-0 z-20 bg-ink/40" aria-label="Close menu" onClick={() => setDrawer(false)} />}
      <div inert={mobile && !drawer} className={`fixed inset-y-0 left-0 z-30 md:static ${drawer ? "" : "-translate-x-full md:translate-x-0"}`}>
        <Sidebar open={mobile || open} view={view} onView={go} onToggle={() => (mobile ? setDrawer(false) : setOpen(!open))}
          onNew={() => { setId(null); setDraft(""); setFile(""); go("Research Assistant"); }} />
      </div>
      <div className="relative flex min-w-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-2 border-b border-line p-2">
            <button className="btn md:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={18} /></button>
            <span className="text-sm text-muted">Alpha: demo responses, nothing is saved</span>
            <button className="btn ml-auto" aria-expanded={roadmap} onClick={() => setRoadmap(!roadmap)}><MapIcon size={18} />Roadmap</button>
          </header>
          {view === "Research Assistant" && !messages.length ? (
            <div className="flex-1 overflow-y-auto px-4"><div className="mx-auto max-w-2xl py-[10vh] text-center">
              <h1><img src="/logo.png" alt="ZERO AI" className="mx-auto w-80 max-w-full" /></h1>
              <p className="mb-8 mt-4 font-display text-lg">Intelligence for Independent Minds.</p>
              {composer}
              <div className="mt-4 grid gap-x-4 text-left sm:grid-cols-2">{starters.map(s => <button key={s} className="border-t border-line py-3 text-left font-serif hover:bg-shade" onClick={() => fill(s)}>{s}</button>)}</div>
            </div></div>
          ) : view === "Research Assistant" ? (
            <>
              <div className="flex-1 overflow-y-auto px-4" aria-live="polite"><div className="mx-auto max-w-2xl space-y-8 py-8">
                <h1 className="sr-only">Conversation</h1>
                {messages.map((m, i) => <Message key={`${id}-${i}-${messages.length}`} m={m}
                  onRetry={i === messages.length - 1 && busy === null && id !== null ? () => respond(id, messages.slice(0, -1)) : undefined} />)}
                {busy === id && <p role="status" className="font-serif text-muted">Preparing a demo response…</p>}
                <div ref={end} />
              </div></div>
              <div className="mx-auto w-full max-w-2xl p-4">{composer}</div>
            </>
          ) : (
            <section className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
              <h1 className="mb-4 font-display text-2xl">{view}</h1>
              {view === "Conversation History" && chats.length ? chats.map(c => <button key={c.id} className="btn w-full text-left" onClick={() => { setId(c.id); go("Research Assistant"); }}>{c.title}</button>)
                : <p className="font-serif text-muted">{view === "Conversation History" ? "No conversations yet. Start one from New Research." : `${view} is planned for a later phase.`}</p>}
            </section>
          )}
        </main>
        {roadmap && <Roadmap done={done} onAsk={fill} onClose={() => setRoadmap(false)} onToggle={i => setDone(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i])} />}
      </div>
    </div>
  );
}
