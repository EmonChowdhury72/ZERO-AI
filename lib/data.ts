import type { Msg } from "./mock";
import { paperKey, type Paper } from "./literature";
export type Chat = { id: number; title: string; messages: Msg[]; done: number[]; stage?: number; projectId?: number };
export type Item = { id: number; title: string; paper?: Paper; projectId?: number };
export type Data = { chats: Chat[]; projects: Item[]; library: Item[]; name: string; enterSends: boolean };
export const empty: Data = { chats: [], projects: [], library: [], name: "", enterSends: true };
export function parse(raw: string | null): Data {
  try {
    const d = { ...empty, ...JSON.parse(raw ?? "{}") };
    const ok = [d.chats, d.projects, d.library].every(Array.isArray) && d.chats.every((c: Chat) => Array.isArray(c?.messages) && Array.isArray(c.done));
    if (!ok) return empty;
    // Older notes have no paper. A damaged paper is dropped, keeping the note.
    d.library = d.library.map((x: Item) => (x.paper && !(Array.isArray(x.paper.authors) && Array.isArray(x.paper.providers) && Array.isArray(x.paper.notices) && Array.isArray(x.paper.conflicts) && typeof x.paper.retrievedAt === "string") ? { ...x, paper: undefined } : x));
    return d;
  } catch { return empty; }
}
export const rename = <T extends Item>(list: T[], id: number, title: string) =>
  title.trim() ? list.map(x => (x.id === id ? { ...x, title: title.trim() } : x)) : list;
export const removeProject = (d: Data, id: number): Data => ({ ...d, projects: d.projects.filter(p => p.id !== id),
  chats: d.chats.map(c => (c.projectId === id ? { ...c, projectId: undefined } : c)),
  library: d.library.map(x => (x.projectId === id ? { ...x, projectId: undefined } : x)) });
export function savePaper(d: Data, paper: Paper, id = Date.now()): Data {
  const key = paperKey(paper);
  if (key && d.library.some(x => x.paper && paperKey(x.paper) === key)) return d;
  return { ...d, library: [{ id, title: paper.title ?? paper.doi ?? "Untitled record", paper }, ...d.library] };
}

export type Draft = { text: string; file: string };
export type Drafts = Record<string, Draft>;
export const blank: Draft = { text: "", file: "" };
export const draftKey = (id: number | null) => String(id ?? "new");
export const editDraft = (all: Drafts, id: number | null, patch: Partial<Draft>): Drafts =>
  ({ ...all, [draftKey(id)]: { ...(all[draftKey(id)] ?? blank), ...patch } });
export const dropDraft = (all: Drafts, id: number | null): Drafts => { const next = { ...all }; delete next[draftKey(id)]; return next; };
export const newSession = (all: Drafts) => ({ id: null, done: [] as number[], drafts: dropDraft(all, null) });
export const isInterrupted = (messages: Msg[], pending: boolean) => !pending && messages.at(-1)?.role === "user";
