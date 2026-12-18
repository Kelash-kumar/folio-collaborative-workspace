import { SortControl } from "./SortControl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Copy,
  Ellipsis,
  FileText,
  Files,
  LayoutGrid,
  List,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Upload,
  Users,
  X,
} from "lucide-react";
import { collections, selectDocuments, sorts, type Collection, type Sort } from "./libraryModel";
import type { Summary } from "../types";
import { user } from "./api";
import { covers } from "../config";
import { Avatar } from "./ui";
import type { useWorkspace } from "./useWorkspace";
import "./library.css";

type Workspace = ReturnType<typeof useWorkspace>;
type Actions = Pick<Workspace, "go" | "star" | "manage" | "duplicate">;
type Props = Actions &
  Pick<
    Workspace,
    "docs" | "collection" | "pinned" | "setModal" | "sidebar" | "setSidebar" | "loading"
  > & { create: () => void };
const date = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
function cover({ id, cover }: Summary) {
  if (cover) return covers[cover - 1].src;
  const index = id.startsWith("example-") ? Number(id.slice(8)) : parseInt(id.slice(0, 4), 16);
  return covers[(index + 1) % covers.length]?.src ?? covers[0].src;
}
function ActionsMenu({
  item,
  manage,
  duplicate,
}: Pick<Actions, "manage" | "duplicate"> & { item: Summary }) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className="item-menu"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        aria-expanded={open}
        aria-label={"More actions for " + item.title}
        ref={trigger}
        onClick={(e) => {
          setAbove(e.currentTarget.getBoundingClientRect().bottom > innerHeight - 166);
          setOpen(!open);
        }}
      >
        <Ellipsis />
      </button>
      {open && (
        <div className={"choices" + (above ? " above" : "")} onClick={() => setOpen(false)}>
          {item.role !== "viewer" && (
            <button onClick={() => manage(item.id, "Rename document")}>
              <Pencil />
              Rename
            </button>
          )}
          <button onClick={() => duplicate(item.id)}>
            <Copy />
            Make a copy
          </button>
          <button onClick={() => manage(item.id, "Document access")}>
            <Users />
            {item.role === "owner" ? "Share" : "View access"}
          </button>
        </div>
      )}
    </div>
  );
}
function DocumentItem({
  item,
  starred,
  go,
  star,
  manage,
  duplicate,
}: Actions & { item: Summary; starred: boolean }) {
  const owner = item.role === "owner" ? "You" : user(item.owner)?.name;
  const role = item.role === "owner" ? "Owner" : item.role === "editor" ? "Editor" : "Viewer";
  return (
    <li className="library-item">
      <button
        className="open-item"
        aria-label={"Open " + item.title}
        title={item.title}
        onClick={() => go({ id: item.id })}
      >
        <span
          className="artwork"
          aria-hidden="true"
          style={{ backgroundImage: "url(" + cover(item) + ")" }}
        />
        <span className="item-heading">
          <FileText />
          <span className="truncate">{item.title}</span>
        </span>
        <span className="excerpt">{item.preview || "Blank document"}</span>
        <span className="byline">
          <Avatar id={item.owner} />
          {owner}
        </span>
        <span className={"permission " + item.role}>{role}</span>
        <time
          title={new Date(item.updated).toLocaleString()}
          dateTime={new Date(item.updated).toISOString()}
        >
          {date.format(item.updated)}
        </time>
      </button>
      <div className="item-actions">
        <button
          aria-label={(starred ? "Unstar " : "Star ") + item.title}
          aria-pressed={starred}
          onClick={() => star(item.id)}
        >
          <Star fill={starred ? "currentColor" : "none"} />
        </button>
        <ActionsMenu {...{ item, manage, duplicate }} />
      </div>
    </li>
  );
}
const empty: Record<Collection, string> = {
  all: "Create a document or import a text file to start writing.",
  mine: "Documents you create or import will appear here.",
  shared: "Documents others share with this account will appear here.",
  starred: "Select the star on a document to keep it here.",
};
export function DocumentLibrary({
  docs,
  collection,
  pinned,
  setModal,
  sidebar,
  setSidebar,
  loading,
  create,
  ...actions
}: Props) {
  const [view, setView] = useState(localStorage.libraryView === "list" ? "list" : "grid");
  const [sort, setSort] = useState<Sort>(() =>
    Object.hasOwn(sorts, localStorage.librarySort) ? localStorage.librarySort : "recent",
  );
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const stars = useMemo(() => new Set(pinned), [pinned]);
  const results = useMemo(
    () => selectDocuments(docs, collection, stars, query, sort),
    [docs, collection, stars, query, sort],
  );
  const clear = () => {
    setQuery("");
    search.current?.focus();
  };
  return (
    <>
      <header className="library-header">
        <button title="Toggle sidebar" onClick={() => setSidebar(!sidebar)}>
          <PanelLeft />
        </button>
        <span className="crumb">Workspace</span>
        <ChevronRight className="crumb" />
        <span>Library</span>
        <div className="spacer" />
        <button title="Refresh documents" onClick={() => actions.go({ collection })}>
          <RefreshCw className={loading ? "spin" : ""} />
        </button>
        <button className="upload" onClick={() => setModal("Import file")}>
          <Upload />
          Import file
        </button>
        <button className="primary" onClick={create}>
          <Plus />
          New document
        </button>
      </header>
      <div className="library-scroll">
        <div className="library">
          <div className="library-title">
            <h1>{collections[collection]}</h1>
            <span aria-live="polite">{results.length}</span>
          </div>
          <div className="library-controls">
            <label className="search">
              <Search />
              <input
                ref={search}
                aria-label="Filter documents"
                placeholder="Search by title"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") clear();
                  if (e.key === "Enter" && results[0]) actions.go({ id: results[0].id });
                }}
              />
              {query && (
                <button title="Clear search" onClick={clear}>
                  <X />
                </button>
              )}
            </label>
            <div className="spacer" />
            <SortControl
              value={sort}
              onChange={(value) => {
                localStorage.librarySort = value;
                setSort(value);
              }}
            />
            <div className="layout-switch" role="group" aria-label="Document layout">
              {(["grid", "list"] as const).map((mode) => {
                const Icon = mode === "grid" ? LayoutGrid : List;
                return (
                  <button
                    key={mode}
                    title={mode === "grid" ? "Grid view" : "List view"}
                    aria-pressed={view === mode}
                    onClick={() => {
                      setView(mode);
                      localStorage.libraryView = mode;
                    }}
                  >
                    <Icon />
                  </button>
                );
              })}
            </div>
          </div>
          {results.length ? (
            <div className={"results " + view}>
              {view === "list" && (
                <div className="list-labels">
                  <span>Name</span>
                  <span>Owner</span>
                  <span>Access</span>
                  <span>Last edited</span>
                </div>
              )}
              <ul>
                {results.map((item) => (
                  <DocumentItem
                    key={item.id}
                    item={item}
                    starred={stars.has(item.id)}
                    {...actions}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <div className="nothing">
              {collection === "starred" ? (
                <Star />
              ) : collection === "shared" ? (
                <Users />
              ) : (
                <Files />
              )}
              <h2>
                {query
                  ? "No matches"
                  : collection === "starred"
                    ? "No starred documents"
                    : collection === "shared"
                      ? "Nothing shared yet"
                      : "No documents yet"}
              </h2>
              <p>{query ? "Try another title or clear your search." : empty[collection]}</p>
              {query ? (
                <button onClick={clear}>Clear search</button>
              ) : (
                <button
                  onClick={() =>
                    collection === "all" ? create() : actions.go({ collection: "all" })
                  }
                >
                  {collection === "all" ? "Create a document" : "Browse all documents"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
