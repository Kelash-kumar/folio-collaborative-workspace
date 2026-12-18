import { useEffect, useRef, useState } from "react";
import { ArrowDownWideNarrow, Check, ChevronDown } from "lucide-react";
import { sorts, type Sort } from "./libraryModel";

const options = Object.entries(sorts) as [Sort, string][];
export function SortControl({ value, onChange }: { value: Sort; onChange: (value: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  function show() {
    setActive(options.findIndex(([key]) => key === value));
    setOpen(true);
  }
  function choose(index: number) {
    onChange(options[index][0]);
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="sort-control"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className="sort-trigger"
        aria-label={"Sort documents, " + sorts[value]}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        <ArrowDownWideNarrow />
        <span>{sorts[value]}</span>
        <ChevronDown className={open ? "sort-chevron expanded" : "sort-chevron"} />
      </button>
      {open && (
        <div
          ref={list}
          tabIndex={-1}
          role="listbox"
          aria-label="Sort documents"
          aria-activedescendant={"sort-option-" + active}
          className="sort-popover"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActive(
                (i) => (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length,
              );
            }
            if (e.key === "Home" || e.key === "End") {
              e.preventDefault();
              setActive(e.key === "Home" ? 0 : options.length - 1);
            }
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              choose(active);
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              trigger.current?.focus();
            }
            if (e.key === "Tab") {
              setOpen(false);
              trigger.current?.focus();
            }
          }}
        >
          <div className="sort-caption" aria-hidden="true">
            Sort by
          </div>
          {options.map(([key, label], i) => (
            <div
              role="option"
              id={"sort-option-" + i}
              key={key}
              aria-selected={value === key}
              className={"sort-option" + (active === i ? " active" : "")}
              onPointerMove={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              {label}
              {value === key && <Check />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
