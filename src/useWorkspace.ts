import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Summary, DocumentRecord, Draft, Grant } from "../types";
import { config } from "../config";
import { client, user } from "./api";
import { address, collections, route, type Collection, type Destination } from "./libraryModel";

type ModalName =
  | "Settings"
  | "Switch account"
  | "Document access"
  | "Import file"
  | "Quick search"
  | "Rename document"
  | "";
type Navigation = Destination | { draft: Draft } | { account: string };
function readStars(): Record<string, string[]> {
  try {
    const value: unknown = JSON.parse(localStorage.stars || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        ([id, items]) =>
          config.users.some((user) => user.id === id) &&
          Array.isArray(items) &&
          items.every((item) => typeof item === "string"),
      ),
    );
  } catch {
    return {};
  }
}
function updated(list: Summary[], doc: Summary) {
  const { id, title, owner, updated, role, cover, preview } = doc;
  return [
    { id, title, owner, updated, role, cover, preview },
    ...list.filter((item) => item.id !== id),
  ];
}
export function useWorkspace() {
  const [person, setPerson] = useState(() => user(localStorage.person)?.id || config.users[0].id);
  const [docs, setDocs] = useState<Summary[]>([]);
  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [collection, setCollection] = useState<Collection>("all");
  const [modal, setModal] = useState<ModalName>("");
  const [target, setTarget] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState("");
  const [sidebar, setSidebar] = useState(innerWidth > 800);
  const [focus, setFocus] = useState(false);
  const [stars, setStars] = useState(readStars);
  const [loading, setLoading] = useState(false);
  const [generation, resetEditor] = useState(0);
  const saveRef = useRef<null | (() => Promise<boolean>)>(null);
  const busy = useRef(false);
  const api = client(person);
  const pinned = stars[person] || [];
  function star(id: string) {
    const current = readStars();
    const ids = current[person] || [];
    const next = {
      ...current,
      [person]: ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id],
    };
    setStars(next);
    localStorage.stars = JSON.stringify(next);
  }
  function close() {
    setModal("");
    setTarget(null);
    setError("");
  }
  async function run(task: () => Promise<void>) {
    if (busy.current) return false;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      await task();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  const current = doc ? address({ id: doc.id }) : address({ collection });
  // Commit history only after the previous draft is safe and the destination loaded.
  async function go(to: Navigation, replace = false) {
    const ok = await run(async () => {
      if (saveRef.current && !(await saveRef.current())) {
        close();
        history.replaceState(null, "", current);
        return;
      }
      const switching = "account" in to;
      const actor = switching ? to.account : person;
      const request = client(actor);
      const refresh = switching || "collection" in to || !generation;
      const list = refresh ? await request<Summary[]>() : docs;
      const id =
        "id" in to
          ? to.id
          : switching && doc
            ? (list.find((d) => d.id === localStorage["last-" + actor]) ?? list[0])?.id
            : undefined;
      const next =
        "draft" in to
          ? await request<DocumentRecord>("", "POST", to.draft)
          : id
            ? await request<DocumentRecord>("/" + id)
            : null;
      const section = "collection" in to ? to.collection : collection;
      const hash = next ? address({ id: next.id }) : address({ collection: section });
      if (replace || switching || !generation) history.replaceState(null, "", hash);
      else if (location.hash !== hash) history.pushState(null, "", hash);
      setDocs((previous) => {
        if ("draft" in to && next) return updated(previous, next);
        const base = refresh ? list : previous;
        return next
          ? base.map((item) =>
              item.id === next.id
                ? {
                    ...item,
                    title: next.title,
                    cover: next.cover,
                    updated: next.updated,
                    role: next.role,
                  }
                : item,
            )
          : base;
      });
      setCollection(section);
      setDoc(next);
      setPerson(actor);
      resetEditor((n) => n + 1);
      localStorage.person = actor;
      if (next) localStorage["last-" + actor] = next.id;
      if (innerWidth <= 800) setSidebar(false);
      setFocus(false);
      close();
    });
    if (!ok && replace) history.replaceState(null, "", current);
  }
  const restore = useEffectEvent(() => {
    void go(route(location.hash), true);
  });
  useEffect(() => {
    restore();
    const breakpoint = matchMedia("(max-width:800px)");
    const resize = () => setSidebar(!breakpoint.matches);
    const sync = (e: StorageEvent) => {
      if (e.key === "stars") setStars(readStars());
    };
    const back = () => restore();
    function shortcuts(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal("Quick search");
      }
      if (e.key === "Escape") {
        setFocus(false);
        if (innerWidth <= 800) setSidebar(false);
      }
    }
    window.addEventListener("storage", sync);
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", shortcuts);
    breakpoint.addEventListener("change", resize);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", shortcuts);
      breakpoint.removeEventListener("change", resize);
    };
  }, []);
  useEffect(() => {
    document.title = (doc?.title ?? collections[collection]) + " · " + config.brand;
  }, [doc, collection]);
  function onSave(id: string, title: string, cover: number) {
    setDoc((prev) => (prev?.id === id ? { ...prev, title, cover } : prev));
    setDocs((list) => {
      const item = list.find((d) => d.id === id);
      return item ? updated(list, { ...item, title, cover, updated: Date.now() }) : list;
    });
  }
  const selected = target ?? doc;
  function access(person: string, role: string) {
    if (!selected) return;
    run(async () => {
      const grants = await api<Grant[]>("/" + selected.id + "/access", "PUT", {
        person,
        role,
      });
      const apply = (item: DocumentRecord | null) =>
        item?.id === selected.id ? { ...item, grants } : item;
      setDoc(apply);
      setTarget(apply);
    });
  }
  function manage(id: string, action: "Document access" | "Rename document") {
    run(async () => {
      const record = await api<DocumentRecord>("/" + id);
      setTarget(record);
      setModal(action);
    });
  }
  function rename(title: string) {
    if (!target || !title.trim()) return;
    run(async () => {
      await api("/" + target.id, "PUT", {
        title: title.trim(),
        body: target.body,
        version: target.version,
      });
      setDocs((list) =>
        updated(list, {
          ...target,
          preview: list.find((d) => d.id === target.id)?.preview,
          title: title.trim(),
          updated: Date.now(),
        }),
      );
      close();
    });
  }
  function duplicate(id: string) {
    run(async () => {
      const source = await api<DocumentRecord>("/" + id);
      const copy = await api<DocumentRecord>("", "POST", {
        title: ("Copy of " + source.title).slice(0, config.titleLimit),
        body: source.body,
        cover: source.cover,
      });
      setDocs((list) => updated(list, copy));
      return showCopy(copy);
    });
  }
  function showCopy(copy: DocumentRecord) {
    history.pushState(null, "", address({ id: copy.id }));
    setDoc(copy);
    resetEditor((n) => n + 1);
    localStorage["last-" + person] = copy.id;
    close();
  }
  return {
    person,
    docs,
    doc,
    collection,
    modal,
    setModal,
    error,
    setError,
    sidebar,
    setSidebar,
    focus,
    setFocus,
    loading,
    generation,
    saveRef,
    api,
    pinned,
    star,
    close,
    go,
    onSave,
    selected,
    access,
    manage,
    rename,
    duplicate,
  };
}
