# Folio Collaborative Workspace

Folio is a full-stack document workspace for creating, editing and sharing pages. Built with TypeScript, React, Tiptap and SQLite. The hosted demo uses a Cloudflare Worker and D1.

[Open the live demo](https://folio-ajaia-kk-2026.chipperstingray8.chatgpt.site/) · [Review folder](https://drive.google.com/drive/folders/1pphfCCcmPWbZXY7D57fS9_lMyHuJ9KYz)

## Quick start

Install Node.js 26 and npm. From the repository root run

```sh
npm ci
npm run build
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The server creates and seeds `data/folio.sqlite` on first start. No API keys or paid services are needed for local use.

For development, keep the server running in one terminal and run `npm run dev` in another. Open the Vite URL printed in the terminal. Restart the server after changing server code. Set `PORT`, `HOST` or `DATA_DIR` to change the listening address or database directory. Stop the server before copying its database files.

## Review the sharing flow

1. Start as Maya Chen and select **New document**. Enter a title and choose a template or write directly.
2. Format text, add a checklist or callout with **Insert**, and wait for **Saved**. Reload to verify persistence.
3. Select **Share**. Grant Leo Park editor access and Nina Patel viewer access.
4. Switch accounts using the sidebar. Open **Shared with me** as Nina to verify read-only access, then as Leo to edit.
5. Switch back to Maya and reopen the document to see Leo’s changes. Revoke Nina’s access and verify the document disappears from her library.
6. Try **Import file** with `sample.txt`. Imports accept nonempty UTF-8 text up to 64 KiB and create a new document.

The demo accounts are simulated and freely switchable. Use fictional content only. The hosted workspace is shared with other visitors.

## Features

- Grid and list libraries with search, sorting, stars and ownership filters
- Rich text, headings, fonts, highlighting, lists, checklists, callouts and code blocks
- Meeting, email, project and weekly templates, page covers and slash commands
- Autosave, revision conflict detection and owner-managed permissions
- Theme and typography preferences, focus mode, outline, zoom and text or print export

## Project structure

```text
src/             React workspace and shared UI
  blocks/        Tiptap extensions, block catalog and insertion menu
server/          API, validation, repository and local SQLite adapter
hosting/         Worker entry point, D1 schema and build script
drizzle/         Database migrations
tests/           API, repository, library and browser checks
config.ts        Shared product settings, fonts, covers and demo users
types.ts         Shared API and document types
```

The local server and hosted Worker share permission checks, validation and repository logic. Saves check both the current revision and the caller’s role. The client flushes pending edits before navigation. See [ARCHITECTURE.md](ARCHITECTURE.md) for tradeoffs.

## Quality checks

```sh
npm run typecheck
npm test
npm run build
npm run test:browser
npm run format:check
```

Browser tests require installed Google Chrome. Set `BROWSER_CHANNEL=msedge` to use Edge. Run the build before browser tests. Tests use temporary databases and do not modify the live workspace.

Use `npm run format` to format source files. After changing the schema, run `npm run db:generate` and review the generated migration.

## Deployment

`npm run build:worker` builds the client and Worker bundle. Hosted deployment requires a Worker environment with a D1 binding named `DB` and the migrations in `drizzle/`. The included Sites project configuration identifies the review deployment. For a standalone Node deployment, build the Dockerfile and mount a writable volume at `/data`.

## Scope and limitations

Sharing uses demo identities and asynchronous edits. Folio does not provide production authentication, live cursors or automatic conflict merging. A conflicting save preserves the local editor contents so they can be copied before reloading. Stars and appearance settings are stored in the browser. The workspace is capped at 250 documents and 512 KiB per body.

See [AI_WORKFLOW.md](AI_WORKFLOW.md) for AI usage and verification, [SUBMISSION.md](SUBMISSION.md) for review materials, and [WALKTHROUGH.txt](WALKTHROUGH.txt) for the earlier shared video link. The updated local walkthrough is included in the review package.
