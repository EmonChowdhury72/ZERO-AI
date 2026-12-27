"use client";
import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Menu } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import Composer from "@/components/Composer";
import Message from "@/components/Message";
import Roadmap from "@/components/Roadmap";
import Panel from "@/components/Panel";
import { Msg, starters } from "@/lib/mock";
import { useStore } from "@/lib/store";
import { ask } from "@/lib/ai";
import { Drafts, blank, draftKey, dropDraft, editDraft, isInterrupted, newSession } from "@/lib/data";

export default function Page() {
  const [open, setOpen] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [roadmap, setRoadmap] = useState(false);
  const [view, setView] = useState("Research Assistant");
  const { data, setData, warning } = useStore();
  const [id, setId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [busy, setBusy] = useState<number[]>([]);
  const [newDone, setNewDone] = useState<number[]>([]);
  const pending = useRef(new Map<number, AbortController>());
  const side = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const chat = data.chats.find(c => c.id === id);
  const messages = chat?.messages ?? [];
  const done = chat ? chat.done : newDone;
  const loading = id !== null && busy.includes(id);
  const { text: draft, file } = drafts[draftKey(id)] ?? blank;
  const setDraft = (text: string) => setDrafts(d => editDraft(d, id, { text }));
  const setFile = (name: string) => setDrafts(d => editDraft(d, id, { file: name }));
  const startNew = () => { const next = newSession(drafts); setId(next.id); setNewDone(next.done); setDrafts(next.drafts); go("Research Assistant"); };

  useEffect(() => {
    const q = window.matchMedia("(max-width: 767px)");
    const sync = () => { setMobile(q.matches); setDrawer(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setDrawer(false); setRoadmap(false); } };
    sync(); q.addEventListener("change", sync); window.addEventListener("keydown", esc);
    return () => { q.removeEventListener("change", sync); window.removeEventListener("keydown", esc); };
  }, []);
  useEffect(() => { end.current?.scrollIntoView(); }, [messages.length, loading]);
  useEffect(() => {
    if (drawer) side.current?.querySelector("button")?.focus();
    else if (wasOpen.current) menu.current?.focus();
    wasOpen.current = drawer;
  }, [drawer]);

  const put = (cid: number, list: Msg[]) => setData(d => ({ ...d, chats: d.chats.map(c => (c.id === cid ? { ...c, messages: list } : c)) }));
  const respond = async (cid: number, history: Msg[], retry = false) => {
    const control = new AbortController();
    pending.current.set(cid, control);
    put(cid, history); setBusy(b => [...b, cid]);
    let answer: Msg;
    try { answer = { role: "assistant", text: await ask(history, control.signal, retry) }; }
    catch { answer = { role: "assistant", error: true, text: control.signal.aborted ? "Stopped. No response was generated." : "The demo request failed, as requested. Select Try again." }; }
    put(cid, [...history, answer]); pending.current.delete(cid); setBusy(b => b.filter(x => x !== cid));
  };
  const send = () => {
    const text = draft.trim() + (file ? `\n\nAttached (not read): ${file}` : "");
    const cid = id ?? Date.now();
    if (!chat) { setData(d => ({ ...d, chats: [{ id: cid, title: draft.trim().slice(0, 80), messages: [], done: newDone }, ...d.chats] })); setId(cid); setNewDone([]); }
    setDrafts(d => dropDraft(d, id));
    respond(cid, [...messages.filter(m => !m.error), { role: "user", text }]);
  };
  const toggle = (i: number) => {
    const next = done.includes(i) ? done.filter(x => x !== i) : [...done, i];
    if (chat) setData(d => ({ ...d, chats: d.chats.map(c => (c.id === id ? { ...c, done: next } : c)) })); else setNewDone(next);
  };
  const remove = (cid: number) => { pending.current.get(cid)?.abort(); setData(d => ({ ...d, chats: d.chats.filter(c => c.id !== cid) })); setDrafts(d => dropDraft(d, cid)); if (cid === id) setId(null); };
  const fill = (s: string) => { setView("Research Assistant"); setDraft(draft.trim() ? `${draft}\n${s}` : s); setTimeout(() => input.current?.focus()); if (window.innerWidth < 1024) setRoadmap(false); };
  const go = (v: string) => { setView(v); setDrawer(false); };
  const composer = <Composer inputRef={input} value={draft} file={file} busy={loading} enterSends={data.enterSends} onStop={() => id !== null && pending.current.get(id)?.abort()} onChange={setDraft} onFile={setFile} onSubmit={send}
    placeholder={messages.length ? "Ask a follow-up" : "What would you like to research?"} />;

  return (
    <div className="flex h-dvh overflow-hidden">
      {drawer && <button className="fixed inset-0 z-20 bg-ink/40" aria-label="Close menu" onClick={() => setDrawer(false)} />}
      <div ref={side} inert={mobile && !drawer} className={`fixed inset-y-0 left-0 z-30 md:static ${drawer ? "" : "-translate-x-full md:translate-x-0"}`}>
        <Sidebar open={mobile || open} view={view} onView={go} onToggle={() => (mobile ? setDrawer(false) : setOpen(!open))}
          onNew={startNew} />
      </div>
      <div inert={drawer} className="relative flex min-w-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-2 border-b border-line p-2">
            <button ref={menu} className="btn md:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={18} /></button>
            <span className="text-sm text-muted">{warning || "Alpha: demo responses, saved only in this browser"}</span>
            <button className="btn ml-auto" aria-expanded={roadmap} onClick={() => setRoadmap(!roadmap)}><MapIcon size={18} />Roadmap</button>
          </header>
          {view === "Research Assistant" && !messages.length ? (
            <div className="flex-1 overflow-y-auto px-4"><div className="mx-auto max-w-2xl py-8 sm:py-[8vh] text-center">
              <h1><img src="/logo.png" alt="ZERO AI" className="mx-auto w-80 max-w-full" /></h1>
              <p className="mb-8 mt-4 font-display text-lg">Intelligence for Independent Minds.</p>
              {composer}
              <div className="mt-4 grid gap-x-4 text-left sm:grid-cols-2">{starters.map(s => <button key={s} className="border-t border-line py-3 text-left font-serif hover:bg-shade" onClick={() => fill(s)}>{s}</button>)}</div>
            </div></div>
          ) : view === "Research Assistant" ? (
            <>
              <div className="flex-1 overflow-y-auto px-4" aria-live="polite"><div className="mx-auto max-w-2xl space-y-8 py-8">
                <h1 className="sr-only">Conversation</h1>
                {messages.map((m, i) => <Message key={`${id}-${i}-${m.text.length}`} m={m}
                  onRetry={i === messages.length - 1 && !loading && id !== null ? () => respond(id, messages.slice(0, -1), true) : undefined} />)}
                {loading && <p role="status" className="font-serif text-muted">Preparing a demo response…</p>}
                {id !== null && isInterrupted(messages, loading) && <div role="alert" className="font-serif">
                  <p>This request was interrupted before a response was saved.</p>
                  <button className="btn border border-line" onClick={() => respond(id, messages.filter(m => !m.error))}>Retry request</button>
                </div>}
                <div ref={end} />
              </div></div>
              <div className="mx-auto w-full max-w-2xl p-4">{composer}</div>
            </>
          ) : (
            <section className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
              <h1 className="mb-4 font-display text-2xl">{view}</h1>
              <Panel view={view} data={data} setData={setData} onDelete={remove} onOpen={c => { setId(c); go("Research Assistant"); }} />
            </section>
          )}
        </main>
        {roadmap && <Roadmap done={done} onAsk={fill} onClose={() => setRoadmap(false)} onToggle={toggle} />}
      </div>
    </div>
  );
}
