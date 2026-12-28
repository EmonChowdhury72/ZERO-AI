import PaperCard from "./PaperCard";
import type { Data } from "@/lib/data";
import { removeProject, rename } from "@/lib/data";
type P = { view: string; data: Data; setData(f: (d: Data) => Data): void; onOpen(id: number): void; onDelete(id: number): void };
export default function Panel({ view, data, setData, onOpen, onDelete }: P) {
  const key = view === "Projects" ? "projects" : view === "Library" ? "library" : "chats";
  const edit = (id: number, old: string) => { const t = window.prompt("New name", old); if (t) setData(d => ({ ...d, [key]: rename(d[key], id, t) })); };
  const remove = (id: number) => {
    if (!window.confirm("Delete permanently?")) return;
    if (key === "chats") onDelete(id);
    else setData(d => (key === "projects" ? removeProject(d, id) : { ...d, library: d.library.filter(x => x.id !== id) }));
  };
  if (view === "Settings") return <div className="space-y-3">
    <label className="flex gap-2"><input type="checkbox" checked={data.enterSends} onChange={e => setData(d => ({ ...d, enterSends: e.target.checked }))} />Enter sends the message</label>
    <p className="text-sm text-muted">Data stays unencrypted in this browser. Avoid sensitive research data.</p>
  </div>;
  if (view === "User Profile") return <label className="block">Display name (local only, no account)
    <input className="mt-1 block w-full rounded border border-muted bg-white p-2" value={data.name} onChange={e => setData(d => ({ ...d, name: e.target.value }))} /></label>;
  return <>
    {key !== "chats" && <form className="mb-4 flex gap-2" onSubmit={e => {
      e.preventDefault(); const form = e.currentTarget; const title = String(new FormData(form).get("t")).trim();
      if (title) { setData(d => ({ ...d, [key]: [{ id: Date.now(), title }, ...d[key]] })); form.reset(); }
    }}><input name="t" aria-label={`New ${view} entry`} placeholder={key === "projects" ? "Project name" : "Your reference or note (unverified)"} className="min-w-0 flex-1 rounded border border-muted bg-white p-2" /><button className="btn border border-line">Add</button></form>}
    {!data[key].length && <p className="font-serif text-muted">Nothing here yet.</p>}
    <ul>{data[key].map(x => <li key={x.id} className="flex flex-wrap items-center gap-1 border-b border-line py-1">
      {key === "chats" ? <button className="btn min-w-0 flex-1 text-left" onClick={() => onOpen(x.id)}>{x.title}</button> : <div className="min-w-0 flex-1 basis-full break-words">{x.title}{data.library.find(l => l.id === x.id)?.paper && <PaperCard p={data.library.find(l => l.id === x.id)!.paper!} />}</div>}
      {key !== "projects" && <select aria-label={`Project for ${x.title}`} className="max-w-32 bg-transparent text-sm" value={[...data.chats, ...data.library].find(c => c.id === x.id)?.projectId ?? ""}
        onChange={e => setData(d => ({ ...d, [key]: d[key].map(c => (c.id === x.id ? { ...c, projectId: Number(e.target.value) || undefined } : c)) }))}>
        <option value="">No project</option>{data.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select>}
      <button className="btn" onClick={() => edit(x.id, x.title)}>Rename</button><button className="btn" onClick={() => remove(x.id)}>Delete</button>
    </li>)}</ul>
  </>;
}
