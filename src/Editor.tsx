import type { Editor as TipEditor } from "@tiptap/react";
import type { DocumentRecord, Api, SaveHandler } from "../types";
import { FontPicker } from "./Appearance";
import { FontMark } from "./FontMark";
import { ReadingBar } from "./ReadingBar";
import { documentMetrics } from "./blocks/metrics";
import { PageCover } from "./PageCover";
import { writingExtensions } from "./blocks/extensions";
import { BlockMenu, StarterCards } from "./blocks/BlockMenu";
import "./blocks/writing.css";
type Props = {
  focus: boolean;
  toggleFocus: () => void;
  doc: DocumentRecord;
  api: Api;
  onSave: SaveHandler;
  saveRef: React.RefObject<null | (() => Promise<boolean>)>;
  toggle: () => void;
  share: () => void;
  star: () => void;
  starred: boolean;
  openLibrary: () => void;
};
import React, { useState, useEffect, useRef } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Maximize2,
  Minimize2,
  LoaderCircle,
  Cloud,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
  Highlighter,
  ChevronDown,
  CloudCheck,
  Star,
  UserPlus,
  PanelLeft,
  ChevronRight,
  Lock,
} from "lucide-react";
import { config } from "../config";
import { useDraft } from "./useDraft";
import { Avatar } from "./ui";
const groups = [
  [
    [Undo2, "Undo", "undo"],
    [Redo2, "Redo", "redo"],
  ],
  [
    [Bold, "Bold", "toggleBold", "bold"],
    [Italic, "Italic", "toggleItalic", "italic"],
    [Underline, "Underline", "toggleUnderline", "underline"],
    [Strikethrough, "Strikethrough", "toggleStrike", "strike"],
  ],
  [
    [List, "Bullet list", "toggleBulletList", "bulletList"],
    [ListOrdered, "Numbered list", "toggleOrderedList", "orderedList"],
    [Quote, "Quote", "toggleBlockquote", "blockquote"],
  ],
  [[RemoveFormatting, "Clear formatting", "clearNodes"]],
] as const;
function Toolbar({ editor }: { editor: TipEditor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      family: String(e.getAttributes("fontFamily").family ?? ""),
      level: e.getAttributes("heading").level || 0,
      highlighted: e.isActive("highlight"),
      marks: Object.fromEntries(
        groups.flat().map((item) => [item[2], item[3] ? e.isActive(item[3]) : false]),
      ),
    }),
  });
  return (
    <div className="tools" role="toolbar" aria-label="Formatting">
      <BlockMenu editor={editor} />
      {groups.map((group, i) => (
        <React.Fragment key={i}>
          {i === 1 && (
            <label className="select">
              <select
                aria-label="Text style"
                value={active.level}
                onChange={(e) => {
                  const level = Number(e.target.value) as 1 | 2 | 3;
                  const chain = editor.chain().focus();
                  (level ? chain.setHeading({ level }) : chain.setParagraph()).run();
                }}
              >
                {["Normal text", "Heading 1", "Heading 2", "Heading 3"].map((s, j) => (
                  <option key={s} value={j}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
          )}
          {i === 1 && (
            <FontPicker
              value={active.family}
              heading={!!active.level}
              onChange={(family) => {
                const chain = editor.chain().focus();
                if (family) chain.setMark("fontFamily", { family }).run();
                else chain.unsetMark("fontFamily").run();
              }}
            />
          )}
          <div className="group">
            {group.map(([Icon, label, cmd]) => (
              <button
                key={cmd}
                title={label}
                aria-label={label}
                aria-pressed={active.marks[cmd]}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  let chain = editor.chain().focus();
                  if (cmd === "clearNodes") chain = chain.unsetAllMarks();
                  chain[cmd]().run();
                }}
              >
                <Icon />
              </button>
            ))}
            {i === 1 && (
              <button
                title="Highlight (Ctrl/⌘ Shift H)"
                aria-label="Highlight"
                aria-pressed={active.highlighted}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => editor.chain().focus().toggleMark("highlight").run()}
              >
                <Highlighter />
              </button>
            )}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
export default function Editor({
  doc,
  api,
  onSave,
  saveRef,
  toggle,
  share,
  star,
  starred,
  openLibrary,
  focus,
  toggleFocus,
}: Props) {
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("folioZoom")) || 100);
  useEffect(() => {
    localStorage.setItem("folioZoom", String(zoom));
  }, [zoom]);
  const read = doc.role === "viewer";
  const draft = useDraft(doc, api, onSave);
  const [title, setTitle] = useState(doc.title);
  const [cover, setCover] = useState(doc.cover);
  const [metrics, setMetrics] = useState({ words: 0, tasks: 0, completed: 0 });
  const wordTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const editor = useEditor({
    extensions: [
      FontMark,
      ...writingExtensions,
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
    ],
    content: doc.body,
    editable: !read,
    editorProps: { attributes: { "aria-label": "Document body" } },
    onCreate: ({ editor }) => setMetrics(documentMetrics(editor)),
    onUpdate: ({ editor }) => {
      draft.change({ readBody: () => editor.getHTML() });
      clearTimeout(wordTimer.current);
      wordTimer.current = setTimeout(() => setMetrics(documentMetrics(editor)), 250);
    },
  });
  useEffect(() => {
    saveRef.current = draft.flush;
    return () => {
      clearTimeout(wordTimer.current);
      saveRef.current = null;
    };
  }, []);
  return (
    <>
      <header>
        <button hidden={focus} title="Toggle sidebar" onClick={toggle}>
          <PanelLeft />
        </button>
        <button className="crumb" onClick={openLibrary}>
          Documents
        </button>
        <ChevronRight className="crumb" size={14} />
        <span className="truncate">{title || config.defaultTitle}</span>
        <button title={starred ? "Unstar" : "Star"} onClick={star}>
          <Star fill={starred ? "#f5b840" : "none"} color={starred ? "#e39d16" : undefined} />
        </button>
        <div className="spacer" />
        <span className="status" role="status">
          {read ? (
            <>
              <Lock />
              View only
            </>
          ) : (
            <>
              {draft.status === "Saving…" ? (
                <LoaderCircle className="spin" />
              ) : draft.status === "Saved" ? (
                <CloudCheck className="saved" />
              ) : (
                <Cloud />
              )}
              {draft.status}
            </>
          )}
        </span>
        <button
          className="focus-toggle"
          aria-pressed={focus}
          title={focus ? "Exit focus mode" : "Focus mode"}
          onClick={toggleFocus}
        >
          {focus ? <Minimize2 /> : <Maximize2 />}
        </button>
        <div className="avatars">
          {[doc.owner, ...doc.grants.map((g) => g.person)].map((id) => (
            <Avatar key={id} id={id} />
          ))}
        </div>
        <button className="primary" onClick={share}>
          <UserPlus />
          {doc.role === "owner" ? "Share" : "Access"}
        </button>
      </header>
      {!read && editor && <Toolbar editor={editor} />}
      {draft.error && (
        <div role="alert">
          {draft.error} <button onClick={draft.flush}>Retry</button>
        </div>
      )}
      <div className="canvas" style={{ "--scale": zoom / 100 } as React.CSSProperties}>
        <article>
          <PageCover
            value={cover}
            editable={!read}
            onChange={(next) => {
              setCover(next);
              draft.change({ cover: next });
            }}
          />
          <div className="page">
            <div className="title-layout">
              <h1 className="print-title">{title || config.defaultTitle}</h1>
              <textarea
                rows={1}
                className="title"
                aria-label="Document title"
                value={title}
                maxLength={config.titleLimit}
                readOnly={read}
                placeholder={config.defaultTitle}
                onFocus={(e) => {
                  if (title === config.defaultTitle) e.target.select();
                }}
                onChange={(e) => {
                  const next = e.target.value.replace(/[\r\n]+/g, " ");
                  setTitle(next);
                  draft.change({ title: next });
                }}
                onBlur={() => setTitle(title.trim() || config.defaultTitle)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    editor?.commands.focus("start");
                  }
                }}
              />
            </div>
            <EditorContent editor={editor} />
            {!read && editor && <StarterCards editor={editor} />}
          </div>
        </article>
      </div>
      {editor && <ReadingBar {...{ editor, title, metrics, zoom, setZoom }} />}
    </>
  );
}
