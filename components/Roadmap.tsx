import { X } from "lucide-react";
import { questions, stages } from "@/lib/mock";
type P = { done: number[]; onToggle(i: number): void; onAsk(s: string): void; onClose(): void };
export default function Roadmap({ done, onToggle, onAsk, onClose }: P) {
  return (
    <aside aria-label="Research roadmap" className="absolute inset-y-0 right-0 z-10 w-80 max-w-full overflow-y-auto border-l border-line bg-paper p-4 lg:static">
      <div className="flex items-center justify-between"><h2 className="font-display">Research roadmap</h2><button className="btn" aria-label="Close roadmap" onClick={onClose}><X size={18} /></button></div>
      <p className="my-2 text-sm text-muted">Start anywhere and revisit stages as your work changes. Ticks track exploration only; they do not show that research is valid or ready to publish.</p>
      <ol>{stages.map(([name, note], i) => (
        <li key={name} className="flex gap-3 border-t border-line py-3">
          <input type="checkbox" className="mt-1 accent-ink" checked={done.includes(i)} onChange={() => onToggle(i)} aria-label={`Mark ${name} as explored`} />
          <div><button className="text-left" onClick={() => onAsk(`Help me with ${name.toLowerCase()}`)}>
            <span className="block text-sm font-medium">{i + 1}. {name}</span><span className="font-serif text-sm text-muted">{note}</span>
          </button>
            <details className="text-sm"><summary className="cursor-pointer text-muted">Suggested question</summary>
              <button className="btn text-left" onClick={() => onAsk(questions[i])}>{questions[i]}</button></details></div>
        </li>))}</ol>
    </aside>
  );
}
