import type { DocumentRecord, Api, SaveHandler } from "../types";
import { useEffect, useRef, useState } from "react";
import { config } from "../config";
export function useDraft(doc: DocumentRecord, api: Api, onSave: SaveHandler) {
  const current = useRef({
      id: doc.id,
      version: doc.version,
      cover: doc.cover,
      title: doc.title,
      readBody: () => doc.body,
    }),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    pending = useRef<Promise<boolean> | null>(null),
    dirty = useRef(false);
  const [status, setStatus] = useState("Saved"),
    [error, setError] = useState("");
  function change(patch: { title?: string; cover?: number; readBody?: () => string }) {
    Object.assign(current.current, patch);
    dirty.current = true;
    setStatus("Unsaved");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, config.saveDelay);
  }
  async function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    if (pending.current) return pending.current.then((ok) => ok && flush());
    if (!dirty.current) return true;
    const { id, readBody, version, cover } = current.current;
    const title = current.current.title.trim() || config.defaultTitle;
    const body = readBody();
    dirty.current = false;
    setStatus("Saving…");
    pending.current = api<{ version: number }>("/" + id, "PUT", {
      title,
      body,
      cover,
      version,
    })
      .then((result) => {
        current.current.version = result.version;
        onSave(id, title, cover);
        setStatus(dirty.current ? "Unsaved" : "Saved");
        setError("");
        return true;
      })
      .catch((e) => {
        dirty.current = true;
        setError(e.message);
        setStatus("Unsaved");
        return false;
      })
      .finally(() => (pending.current = null));
    return pending.current;
  }
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (dirty.current || pending.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flush();
      }
    }
    window.addEventListener("beforeunload", guard);
    window.addEventListener("keydown", shortcut);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("beforeunload", guard);
      window.removeEventListener("keydown", shortcut);
    };
  }, []);
  return { change, flush, status, error };
}
