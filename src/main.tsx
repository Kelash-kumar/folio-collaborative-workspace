import { useWorkspace } from "./useWorkspace";
import { DocumentLibrary } from "./DocumentLibrary";
import { collections, type Collection } from "./libraryModel";
import { createRoot } from "react-dom/client";
import {
  UserRound,
  Plus,
  Upload,
  Files,
  Users,
  Star,
  FileText,
  ChevronsUpDown,
  Check,
  Search,
  Moon,
  Settings2,
  Sun,
  X,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/source-serif-4/index.css";
import "./style.css";
import "./scrollbars.css";
import { Typography, Settings, useAppearance } from "./Appearance";
import { config } from "../config";
import { client, importText, user } from "./api";
import { Library } from "./Library";
import Editor from "./Editor";
import { Avatar, Modal, Sharing } from "./ui";

const icons = { all: Files, mine: UserRound, shared: Users, starred: Star };
function Workspace() {
  const { prefs, dark, update } = useAppearance();
  const workspace = useWorkspace();
  const {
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
  } = workspace;
  const create = () => go({ draft: { title: config.defaultTitle, body: "<p></p>" } });
  return (
    <div className={focus ? "shell focused" : "shell"}>
      {sidebar && !focus && (
        <>
          <div className="shade" onClick={() => setSidebar(false)} />
          <aside inert={loading}>
            <div className="brand">
              <img src="/folio.svg" alt="" width="32" height="32" />
              {config.brand}
              <div className="spacer" />
              <button
                title={dark ? "Light mode" : "Dark mode"}
                onClick={() => update({ mode: dark ? "Light" : "Dark" })}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              <button
                className="mobile-close"
                title="Close sidebar"
                onClick={() => setSidebar(false)}
              >
                <X />
              </button>
            </div>
            {doc && (
              <button className="primary" onClick={create}>
                <Plus />
                New document
              </button>
            )}
            <button className="quick" onClick={() => setModal("Quick search")}>
              <Search />
              Search <kbd>{navigator.platform.includes("Mac") ? "⌘ K" : "Ctrl K"}</kbd>
            </button>
            <nav aria-label="Library">
              {(Object.keys(collections) as Collection[]).map((key) => {
                const Icon = icons[key];
                return (
                  <button
                    key={key}
                    aria-current={!doc && collection === key ? "page" : undefined}
                    onClick={() => go({ collection: key })}
                  >
                    <Icon />
                    {collections[key]}
                  </button>
                );
              })}
              {doc && (
                <button className="import" onClick={() => setModal("Import file")}>
                  <Upload />
                  Import file
                </button>
              )}
            </nav>
            {!!docs.length && <small>Recent documents</small>}
            <div className="recent">
              {docs.slice(0, config.recentLimit).map((d) => (
                <button
                  key={d.id}
                  className={doc?.id === d.id ? "selected" : ""}
                  onClick={() => go({ id: d.id })}
                >
                  <FileText />
                  <span className="truncate">{d.title}</span>
                  {pinned.includes(d.id) ? (
                    <Star className="pinned" fill="currentColor" />
                  ) : (
                    d.owner !== person && <Users size={14} />
                  )}
                </button>
              ))}
            </div>
            <button className="settings-button" onClick={() => setModal("Settings")}>
              <Settings2 />
              Settings
            </button>
            <button
              className="account"
              title="Switch account"
              onClick={() => setModal("Switch account")}
            >
              <Avatar id={person} />
              <div>
                {user(person)!.name}
                <span>Demo account</span>
              </div>
              <ChevronsUpDown />
            </button>
          </aside>
        </>
      )}
      <main inert={loading} aria-busy={loading}>
        {error && !modal && (
          <div role="alert">
            {error}
            <button onClick={() => go({ collection })}>Reload</button>
          </div>
        )}
        {loading && !generation ? (
          <div className="splash" role="status">
            <img src="/folio.svg" width="40" alt="Loading workspace" />
          </div>
        ) : doc ? (
          <Typography.Provider value={prefs.font}>
            <Editor
              key={generation}
              {...{ doc, api, onSave, saveRef, focus }}
              toggleFocus={() => setFocus(!focus)}
              star={() => star(doc.id)}
              starred={pinned.includes(doc.id)}
              share={() => setModal("Document access")}
              toggle={() => setSidebar(!sidebar)}
              openLibrary={() => go({ collection })}
            />
          </Typography.Provider>
        ) : (
          <DocumentLibrary
            key={person + collection}
            {...{
              docs,
              collection,
              pinned,
              setModal,
              sidebar,
              setSidebar,
              loading,
              create,
              go,
              star,
              manage,
              duplicate,
            }}
          />
        )}
      </main>
      {modal && (
        <Modal title={modal} close={close}>
          {error && <div role="alert">{error}</div>}
          {modal === "Settings" && <Settings {...{ prefs, update, close }} />}
          {modal === "Switch account" &&
            config.users.map((u) => (
              <button className="row" key={u.id} onClick={() => go({ account: u.id })}>
                <Avatar id={u.id} />
                {u.name}
                {person === u.id && <Check />}
              </button>
            ))}
          {modal === "Document access" && selected && (
            <Sharing loading={loading} doc={selected} update={access} />
          )}
          {modal === "Import file" && (
            <>
              <p>
                Import a UTF-8 .txt file up to {config.importBytes / 1024} KiB as a new editable
                document.
              </p>
              <input
                type="file"
                accept=".txt"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  try {
                    go({ draft: await importText(file) });
                  } catch (err) {
                    setError((err as Error).message);
                  }
                }}
              />
            </>
          )}
          {modal === "Quick search" && (
            <Library docs={docs} person={person} navigate={(id) => go({ id })} />
          )}
          {modal === "Rename document" && selected && (
            <form
              className="rename"
              onSubmit={(event) => {
                event.preventDefault();
                rename(String(new FormData(event.currentTarget).get("title")));
              }}
            >
              <input
                name="title"
                aria-label="New title"
                required
                pattern=".*\S.*"
                defaultValue={selected.title}
                maxLength={config.titleLimit}
                onFocus={(e) => e.target.select()}
              />
              <button className="primary" disabled={loading}>
                Save changes
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Workspace />);
