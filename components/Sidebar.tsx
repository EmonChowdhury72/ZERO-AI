import { Search, BookOpen, FolderClosed, History, MessageSquare, PanelLeft, Plus, Settings, User } from "lucide-react";
export const nav = [["Research Assistant", MessageSquare], ["Projects", FolderClosed], ["Library", BookOpen], ["Literature Search", Search],
  ["Conversation History", History], ["Settings", Settings], ["User Profile", User]] as const;
type P = { open: boolean; view: string; onToggle(): void; onNew(): void; onView(v: string): void };
export default function Sidebar({ open, view, onToggle, onNew, onView }: P) {
  const label = open ? "" : "sr-only";
  return (
    <nav aria-label="Main" className={`flex h-full flex-col gap-1 overflow-y-auto border-r border-line bg-shade p-2 ${open ? "w-64" : "w-64 md:w-14"}`}>
      <div className="mb-3 flex items-center justify-between">
        {open && <img src="/logo.png" alt="ZERO AI" className="ml-2 w-32" />}
        <button className="btn" onClick={onToggle} aria-label="Toggle sidebar" aria-expanded={open}><PanelLeft size={18} /></button>
      </div>
      <button className="btn border border-line" onClick={onNew} title="New Research"><Plus size={18} /><span className={label}>New Research</span></button>
      {nav.map(([name, Icon], i) => (
        <button key={name} title={name} onClick={() => onView(name)} aria-current={view === name ? "page" : undefined}
          className={`btn ${view === name ? "bg-line" : ""} ${name === "Settings" ? "mt-auto" : ""}`}>
          <Icon size={18} /><span className={label}>{name}</span>
        </button>
      ))}
    </nav>
  );
}
