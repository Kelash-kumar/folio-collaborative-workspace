import { useState, useRef, useEffect } from "react";
import { FileText, Search } from "lucide-react";
import { user } from "./api";
import type { Summary } from "../types";
type LibraryProps = {
  docs: Summary[];
  person: string;

  navigate: (id: string) => void;
};
export function Library({
  docs,
  person,

  navigate,
}: LibraryProps) {
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    field.current?.focus();
  }, []);
  const search = query.trim().toLowerCase();
  const filtered = docs.filter((doc) => doc.title.toLowerCase().includes(search));
  return (
    <>
      <label className="search">
        <Search />
        <input
          ref={field}
          aria-label="Search documents"
          onKeyDown={(e) => {
            if (!filtered.length) return;
            if (e.key === "Enter") {
              e.preventDefault();
              navigate(filtered[active].id);
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const next =
                (active + (e.key === "ArrowDown" ? 1 : -1) + filtered.length) % filtered.length;
              setActive(next);
              e.currentTarget
                .closest("section")
                ?.querySelectorAll(".result")
                [next]?.scrollIntoView({ block: "nearest" });
            }
          }}
          placeholder="Search documents"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
        />
      </label>
      {filtered.map((d, i) => (
        <button
          className={i === active ? "row result highlighted" : "row result"}
          key={d.id}
          onClick={() => navigate(d.id)}
        >
          <FileText />
          <span className="truncate">{d.title}</span>
          <div className="spacer" />
          <span className="role">
            {d.owner === person ? "Owned by you" : user(d.owner)!.name + " · " + d.role}
          </span>
        </button>
      ))}
      {!filtered.length && <p>No documents found.</p>}
    </>
  );
}
