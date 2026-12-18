# Why Folio works this way

## Product decision

The first useful outcome is a teammate opening a saved document with the intended permissions. Folio prioritizes that round trip. TipTap handles browser selection, lists, formatting and undo. The product handles naming, saving, import, discovery and sharing. Plain text import keeps the conversion predictable and avoids storing uploads.

## One API across two runtimes

React calls /api/documents with a simulated account identifier. Express runs locally against SQLite. The hosted Worker runs against D1. Both invoke the same TypeScript handler, validator and Documents repository. The base repository contains the shared single-row lookup. Database adapters implement query, execute and batch. One set of Drizzle migrations defines the schema.

The documents table holds an immutable owner, a title, sanitized HTML, modification time, a version and an optional cover ID. A grant is unique per document and recipient. Only owners change grants. Editors can change the title, cover and body. Viewers can read. A request without access receives 404. The account header is a demo convenience and provides no proof of identity.

## Keeping edits safe

The client waits 550 ms after typing before serializing editor HTML. It serializes outstanding saves, flushes before navigation and warns before leaving with unsaved work. A conditional update checks the submitted version and edit permission together. A successful write increments the version. A stale save returns 409 and preserves the local editor contents so the user can copy changes before reloading. The editor does not merge concurrent keystrokes.

The toolbar and slash menu share a typed block catalog in src/blocks. Templates insert ordinary editable nodes in one editor transaction. The server preserves approved task state, callout types and highlights in sanitized HTML. Interactive checkboxes are built by the editor. Cover IDs refer to bundled images and follow the same revision check as text changes. Clients that omit the cover field preserve the existing value.

Font overrides use TipTap marks with a data-font attribute. Client and server share the allowlist in config.ts. The server removes inline CSS and the editor reconstructs font styles from known names. Browser-wide appearance preferences are separate from document content.

The server validates titles and document sizes and allows only supported rich-text markup. Text imports are escaped before conversion. The library lists summaries and loads content on demand. A document and its grants load in one query. An ordinary save uses one write. Failed writes use an extra permission lookup to explain the failure. Local SQLite reuses prepared statements. The Worker caches decoded static assets within each running instance.

## Limits and next work

The demo caps the workspace at 250 documents and each body at 512 KiB. The client filters the bounded summary list in memory. Other sessions see changes when they reopen or refresh. Revocation prevents subsequent requests but cannot erase content already displayed. There is no real authentication, live presence, revision history or DOCX import.

With another two to four hours, prioritize a recoverable local draft and a compare-and-save-copy flow for conflicts. Add a two-tab browser test for that flow. Before a production rollout, replace the account selector with authenticated identities, isolate tenants, add quotas and backups, and move search and pagination to the database as collections grow.
