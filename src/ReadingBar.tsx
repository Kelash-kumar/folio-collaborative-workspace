import type { Editor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { ListTree, Minus, Plus, ChevronUp, Clock3, Download, Printer } from "lucide-react";
import { config } from "../config";
import { plainText, type Metrics } from "./blocks/metrics";
type Props = {
  editor: Editor;
  title: string;
  metrics: Metrics;
  zoom: number;
  setZoom: (value: number) => void;
};
function download(title: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  link.download = (title.trim() || config.defaultTitle).replace(/[<>:"/\\|?*]/g, "-") + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function ReadingBar({ editor, title, metrics, zoom, setZoom }: Props) {
  const { words, tasks, completed } = metrics;
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const headings = () =>
    Array.from(editor.view.dom.querySelectorAll("h1,h2,h3")).filter((node) =>
      node.textContent?.trim(),
    );
  const [items, setItems] = useState<Element[]>([]);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  return (
    <footer>
      <div className="outline" ref={panel}>
        <button
          aria-label="Document outline"
          title="Document outline"
          ref={trigger}
          aria-expanded={open}
          onClick={() => {
            setItems(headings());
            setOpen(!open);
          }}
        >
          <ListTree />
          <span>Outline</span>
          <ChevronUp />
        </button>
        {open && (
          <div className="popover">
            <small>Document outline</small>
            <button
              onClick={() => {
                editor.view.dom.closest(".canvas")?.scrollTo({ top: 0 });
                setOpen(false);
              }}
            >
              <strong className="truncate">{title || config.defaultTitle}</strong>
            </button>
            {items.map((node, i) => (
              <button
                key={i}
                onClick={() => {
                  node.scrollIntoView({ block: "start" });
                  setOpen(false);
                }}
              >
                <span className="level">{node.tagName}</span>
                <span className="truncate">{node.textContent}</span>
              </button>
            ))}
            {!items.length && <p>Add headings to navigate this document.</p>}
          </div>
        )}
      </div>
      <span className="metric">
        {words} {words === 1 ? "word" : "words"}
      </span>
      <span className="reading">
        <Clock3 />
        {Math.max(1, Math.ceil(words / 220))} min read
      </span>
      {tasks > 0 && (
        <button
          className="task-meter"
          title={tasks === completed ? "All tasks complete" : "Jump to first unfinished task"}
          aria-label={
            completed +
            " of " +
            tasks +
            " tasks complete" +
            (tasks === completed ? "" : ", jump to first unfinished task")
          }
          onClick={() => {
            const first = editor.view.dom.querySelector(
              tasks === completed ? 'li[data-checked="true"]' : 'li[data-checked="false"]',
            );
            first?.scrollIntoView({ block: "center" });
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" strokeWidth={3}>
            <circle cx={10} cy={10} r={8} stroke="var(--line)" />
            <circle
              cx={10}
              cy={10}
              r={8}
              stroke="currentColor"
              pathLength={1}
              strokeDasharray={completed / tasks + " 1"}
              transform="rotate(-90 10 10)"
            />
          </svg>
          {completed}/{tasks}
          <span>done</span>
        </button>
      )}
      <div className="spacer" />
      <button
        title="Download text"
        aria-label="Download text"
        onClick={() => download(title, plainText(editor))}
      >
        <Download />
      </button>
      <button
        title="Print or save PDF"
        aria-label="Print or save PDF"
        onClick={() => window.print()}
      >
        <Printer />
      </button>
      <div className="zoom">
        <button aria-label="Zoom out" disabled={zoom <= 80} onClick={() => setZoom(zoom - 10)}>
          <Minus />
        </button>
        <button title="Reset zoom" onClick={() => setZoom(100)}>
          {zoom}%
        </button>
        <button aria-label="Zoom in" disabled={zoom >= 150} onClick={() => setZoom(zoom + 10)}>
          <Plus />
        </button>
      </div>
    </footer>
  );
}
