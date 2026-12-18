import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "../ui";
import { autoUpdate, computePosition, flip, offset, shift, size } from "@floating-ui/dom";
import { CornerDownLeft, Plus, Search, LayoutGrid, ArrowRight } from "lucide-react";
import { useEditorState, type Editor } from "@tiptap/react";
import { catalog, insertBlock, slashQuery, templates, type Block } from "./catalog";

export function StarterCards({ editor }: { editor: Editor }) {
  const blank = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e.state.doc.childCount === 1 &&
      e.state.doc.firstChild?.type.name === "paragraph" &&
      !e.state.doc.firstChild.content.size,
  });
  const [browse, setBrowse] = useState(false);
  const [meeting, setMeeting] = useState(false);
  if (!blank) return null;
  return (
    <div className="starters" role="group" aria-label="Document templates">
      <div className="starter-head">
        <span className="starter-symbol">
          <LayoutGrid />
        </span>
        <div>
          <strong>Start writing</strong>
          <p>Choose a template to give your page a head start.</p>
        </div>
      </div>
      <div className="starter-grid">
        {templates.map((item) => {
          const { icon: Icon, label, detail } = item;
          return (
            <button
              key={label}
              onClick={() =>
                label === "Meeting notes" ? setMeeting(true) : insertBlock(editor, item)
              }
            >
              <span className="starter-icon">
                <Icon />
              </span>
              <span>
                <strong>{label}</strong>
                <span>{detail}</span>
              </span>
            </button>
          );
        })}
      </div>
      <button className="browse-templates" onClick={() => setBrowse(true)}>
        Browse all templates <ArrowRight />
      </button>
      {browse && (
        <Modal title="Templates" close={() => setBrowse(false)}>
          <div className="template-browser">
            {templates.map((item) => (
              <button
                key={item.label}
                onClick={() => {
                  setBrowse(false);
                  if (item.label === "Meeting notes") setMeeting(true);
                  else insertBlock(editor, item);
                }}
              >
                <item.icon />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.detail}</small>
                </span>
                <ArrowRight />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {meeting && (
        <MeetingDetails
          onClose={() => setMeeting(false)}
          onInsert={(date, event, attendees) => {
            const base = templates.find((t) => t.label === "Meeting notes")!;
            const nodes = base.nodes.map((node) =>
              node.type === "callout"
                ? {
                    ...node,
                    content: [
                      {
                        type: "text",
                        text:
                          [
                            date && "Date: " + date,
                            event && "Event: " + event,
                            attendees && "Attendees: " + attendees,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Add meeting details",
                      },
                    ],
                  }
                : node,
            );
            insertBlock(editor, { ...base, nodes });
            setMeeting(false);
          }}
        />
      )}
    </div>
  );
}

function MeetingDetails({
  onClose,
  onInsert,
}: {
  onClose: () => void;
  onInsert: (date: string, event: string, attendees: string) => void;
}) {
  const [date, setDate] = useState("");
  const [event, setEvent] = useState("");
  const [attendees, setAttendees] = useState("");
  return (
    <Modal title="Meeting notes" close={onClose}>
      <form
        className="meeting-form"
        onSubmit={(e) => {
          e.preventDefault();
          onInsert(date, event.trim(), attendees.trim());
        }}
      >
        <label>
          Meeting name
          <input
            value={event}
            maxLength={120}
            onChange={(e) => setEvent(e.target.value)}
            placeholder="e.g. Weekly product sync"
          />
        </label>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Attendees
          <input
            value={attendees}
            maxLength={240}
            onChange={(e) => setAttendees(e.target.value)}
            placeholder="Names, separated by commas"
          />
        </label>
        <button className="primary" type="submit">
          Insert meeting notes <ArrowRight />
        </button>
      </form>
    </Modal>
  );
}

type MenuState = { source: "typing" | "toolbar"; query: string };
export function BlockMenu({ editor }: { editor: Editor }) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => {
      const query = editor.isFocused ? slashQuery(editor) : null;
      setMenu(query === null ? null : { source: "typing", query });
    };
    const dismiss = () => setMenu((prev) => (prev?.source === "typing" ? null : prev));
    editor.on("update", update).on("selectionUpdate", update).on("blur", dismiss);
    return () => {
      editor.off("update", update).off("selectionUpdate", update).off("blur", dismiss);
    };
  }, [editor]);
  return (
    <>
      <div className="group">
        <button
          ref={trigger}
          className="add-block"
          title="Insert block"
          aria-label="Insert block"
          aria-expanded={!!menu}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setMenu(menu ? null : { source: "toolbar", query: "" })}
        >
          <Plus />
          <span>Insert</span>
        </button>
      </div>
      {menu &&
        createPortal(
          <Panel editor={editor} menu={menu} trigger={trigger} setMenu={setMenu} />,
          document.body,
        )}
    </>
  );
}

type PanelProps = {
  editor: Editor;
  menu: MenuState;
  trigger: React.RefObject<HTMLButtonElement | null>;
  setMenu: (menu: MenuState | null) => void;
};

function Panel({ editor, menu, trigger, setMenu }: PanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const typing = menu.source === "typing";
  const [index, setIndex] = useState(0);
  const term = menu.query.trim().toLowerCase();
  const results = catalog.filter((item) =>
    [item.label, item.aliases, templates.includes(item) ? "template" : "", item.detail]
      .join(" ")
      .toLowerCase()
      .includes(term),
  );
  const active = Math.min(index, results.length - 1);
  function choose(item: Block) {
    setMenu(null);
    insertBlock(editor, item, typing);
  }
  useLayoutEffect(() => {
    setIndex(0);
  }, [term]);
  useLayoutEffect(() => {
    const popup = panel.current!;
    const anchor = typing
      ? {
          contextElement: editor.view.dom,
          getBoundingClientRect: () => {
            const { left, top, bottom } = editor.view.coordsAtPos(
              editor.state.selection.$from.start(),
            );
            return new DOMRect(left, top, 0, bottom - top);
          },
        }
      : trigger.current!;
    let positioned = false;
    let disposed = false;
    const stop = autoUpdate(anchor, popup, () => {
      void computePosition(anchor, popup, {
        strategy: "fixed",
        placement: "bottom-start",
        middleware: [
          offset(7),
          flip({ padding: 10 }),
          shift({ padding: 10 }),
          size({
            padding: 10,
            apply({ availableHeight }) {
              popup.style.maxHeight = Math.max(90, Math.min(368, availableHeight)) + "px";
            },
          }),
        ],
      }).then(({ x, y }) => {
        if (disposed) return;
        Object.assign(popup.style, {
          left: x + "px",
          top: y + "px",
          visibility: "visible",
        });
        if (!positioned && !typing) search.current?.focus({ preventScroll: true });
        positioned = true;
      });
    });
    return () => {
      disposed = true;
      stop();
    };
  }, [editor, typing, trigger]);
  useLayoutEffect(() => {
    panel.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    if (!typing || active < 0) return;
    const dom = editor.view.dom;
    dom.setAttribute("aria-controls", "insert-options");
    dom.setAttribute("aria-activedescendant", "block-item-" + active);
    return () => {
      dom.removeAttribute("aria-controls");
      dom.removeAttribute("aria-activedescendant");
    };
  }, [editor, typing, active, term]);
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Tab") {
      setMenu(null);
      return;
    }
    if (e.key === "Escape") {
      setMenu(null);
      if (!typing) trigger.current?.focus();
    } else if (!results.length) return;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      setIndex((active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (e.key === "Enter") choose(results[active]);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  useLayoutEffect(() => {
    const list = panel.current!;
    const outside = (event: Event) => {
      const node = event.target as Node;
      if (
        !list.contains(node) &&
        !trigger.current?.contains(node) &&
        !(typing && editor.view.dom.contains(node))
      )
        setMenu(null);
    };
    const keydown = (e: KeyboardEvent) => handleKey(e);
    const target = typing ? editor.view.dom : list;
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    target.addEventListener("keydown", keydown, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      target.removeEventListener("keydown", keydown, true);
    };
  }, [editor, typing, setMenu, trigger]);
  return (
    <div
      className="block-menu"
      ref={panel}
      onMouseDown={(e) => {
        if (e.target !== search.current) e.preventDefault();
      }}
    >
      {!typing && (
        <label className="block-search">
          <Search />
          <input
            ref={search}
            role="combobox"
            aria-controls="insert-options"
            aria-expanded="true"
            aria-activedescendant={active >= 0 ? "block-item-" + active : undefined}
            type="search"
            placeholder="Find a block or template"
            aria-label="Find a block or template"
            value={menu.query}
            onChange={(e) => setMenu({ ...menu, query: e.target.value })}
          />
          <kbd>/</kbd>
        </label>
      )}
      <div className="block-options" id="insert-options" role="listbox" aria-label="Insert a block">
        {results.map((item, i) => {
          const { label, detail, icon: Icon } = item;
          const template = templates.includes(item);
          return (
            <div role="presentation" key={label}>
              {(i === 0 || template !== templates.includes(results[i - 1])) && (
                <div className="block-group">{template ? "Templates" : "Blocks"}</div>
              )}
              <button
                role="option"
                tabIndex={-1}
                id={"block-item-" + i}
                aria-selected={i === active}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse" && active !== i) setIndex(i);
                }}
                onClick={() => choose(item)}
              >
                <span className="block-icon">
                  <Icon />
                </span>
                <span>
                  <strong>{label}</strong>
                  <span>{detail}</span>
                </span>
                {i === active && <CornerDownLeft />}
              </button>
            </div>
          );
        })}
        {!results.length && <div className="block-empty">No matches. Try “task” or “heading”.</div>}
      </div>
    </div>
  );
}
