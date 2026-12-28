import { isRetracted, MAX_SOURCES, sourceRef } from "@/lib/evidence";
import type { Item } from "@/lib/data";
export type Pick = { on: boolean; refs: string[] };
export default function EvidencePicker({ library, value, onChange }: { library: Item[]; value: Pick; onChange(v: Pick): void }) {
  const usable = library.flatMap(x => (x.paper && sourceRef(x.paper) ? [{ ref: sourceRef(x.paper)!, title: x.title, notices: x.paper.notices }] : []));
  return <fieldset className="mb-2 text-sm">
    <label className="flex gap-2"><input type="checkbox" checked={value.on} onChange={e => onChange({ ...value, on: e.target.checked })} />Evidence Mode</label>
    {value.on && <div className="max-h-32 overflow-y-auto border-l border-line pl-3">
      <p className="text-muted">Choose up to {MAX_SOURCES} saved records ({value.refs.length} selected). Only abstracts can be read, never full papers. Abstracts and metadata are sent to Groq.</p>
      {!usable.length && <p>Save records from Literature Search first.</p>}
      {value.refs.filter(r => !usable.some(u => u.ref === r)).map(r => <button type="button" key={r} className="btn" onClick={() => onChange({ ...value, refs: value.refs.filter(x => x !== r) })}>Remove {r}</button>)}
      {usable.map(u => <label key={u.ref} className="flex gap-2"><input type="checkbox" checked={value.refs.includes(u.ref)} disabled={!value.refs.includes(u.ref) && value.refs.length >= MAX_SOURCES}
        onChange={e => onChange({ ...value, refs: e.target.checked ? [...value.refs, u.ref] : value.refs.filter(r => r !== u.ref) })} />{u.title}{u.notices.length ? ` (notice: ${u.notices.join(", ")}${isRetracted({ notices: u.notices, title: u.title }) ? "; will not be used as evidence" : ""})` : ""}</label>)}
    </div>}
  </fieldset>;
}
