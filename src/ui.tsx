import type { DocumentRecord } from "../types";
import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { user } from "./api";
import { config } from "../config";
export function Avatar({ id }: { id: string }) {
  const { color, name } = user(id)!;
  return (
    <span title={name} style={{ background: color }} className="avatar">
      {name
        .split(" ")
        .map((n) => n[0])
        .join("")}
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLInputElement>(".search input, .rename input")?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="row">
          <h2>{title}</h2>
          <button title="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Sharing({
  doc,
  update,
  loading,
}: {
  loading: boolean;
  doc: DocumentRecord;
  update: (person: string, role: string) => void;
}) {
  return (
    <>
      <p>{doc.title}</p>
      {config.users.map(({ id, name }) => (
        <div key={id} className="row">
          <Avatar id={id} />
          <b>{name}</b>
          <div className="spacer" />
          {id === doc.owner ? (
            "Owner"
          ) : (
            <select
              aria-label={name + " access"}
              disabled={loading || doc.role !== "owner"}
              value={doc.grants.find((g) => g.person === id)?.role || "remove"}
              onChange={(e) => update(id, e.target.value)}
            >
              <option value="remove">No access</option>
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </select>
          )}
        </div>
      ))}
      <p>Changes apply immediately. Switch accounts in the sidebar to check access.</p>
    </>
  );
}
