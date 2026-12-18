import type { Draft, DocumentRecord, Grant, Summary, Role } from "../types.ts";
import { config } from "../config.ts";

type Value = string | number | null;
export type Statement = { sql: string; values: Value[] };
export interface Database {
  query<T>(sql: string, ...values: Value[]): Promise<T[]>;
  execute(sql: string, ...values: Value[]): Promise<number>;
  batch(statements: Statement[]): Promise<void>;
}
export class BaseRepository {
  protected readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }
  protected async first<T>(sql: string, ...values: Value[]): Promise<T | undefined> {
    return (await this.db.query<T>(sql, ...values))[0];
  }
}

const scope = `CASE WHEN d.owner=? THEN 'owner' ELSE g.role END AS role
 FROM documents d LEFT JOIN grants g ON g.doc=d.id AND g.person=?
 WHERE (d.owner=? OR g.role IS NOT NULL)`;
const grantFields = "SELECT person,role FROM grants WHERE doc=? ORDER BY person";

export class Documents extends BaseRepository {
  async list(actor: string) {
    const rows = await this.db.query<Summary & { snippet: string }>(
      `SELECT d.id,d.owner,d.title,d.updated,d.cover,substr(d.body,1,640) AS snippet,${scope} ORDER BY d.updated DESC,d.rowid DESC`,
      actor,
      actor,
      actor,
    );
    // Excerpts are plain text. Only the single-document endpoint returns editable HTML.
    return rows.map(({ snippet, ...item }) => ({
      ...item,
      preview: snippet
        .replace(/<\/(p|h[1-3]|li|blockquote)>|<br\s*\/?>/gi, " ")
        .replace(/<[^>]*(>|$)/g, "")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180),
    }));
  }
  async get(id: string, actor: string): Promise<DocumentRecord | undefined> {
    const row = await this.first<Omit<DocumentRecord, "grants"> & { permissions: string }>(
      `
 SELECT d.*, (SELECT json_group_array(json_object('person', person, 'role', role)) FROM grants WHERE doc=d.id) AS permissions,
 ${scope} AND d.id=?`,
      actor,
      actor,
      actor,
      id,
    );
    if (!row) return;
    const { permissions, ...doc } = row;
    return { ...doc, grants: JSON.parse(permissions) };
  }
  async role(id: string, actor: string) {
    const row = await this.first<{ role: Role }>(
      `SELECT ${scope} AND d.id=?`,
      actor,
      actor,
      actor,
      id,
    );
    return row?.role;
  }
  async create(owner: string, draft: Draft): Promise<DocumentRecord | undefined> {
    const id = crypto.randomUUID(),
      updated = Date.now();
    const inserted = await this.db.execute(
      `INSERT INTO documents(id,owner,title,body,updated,cover)
 SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM documents) < ?`,
      id,
      owner,
      draft.title,
      draft.body,
      updated,
      draft.cover ?? 0,
      config.documentLimit,
    );
    if (inserted)
      return {
        ...draft,
        id,
        owner,
        updated,
        role: "owner",
        version: 1,
        cover: draft.cover ?? 0,
        grants: [],
      };
  }
  save(id: string, actor: string, version: number, draft: Draft) {
    // Enforce both the revision and the current grant at the instant of the write.
    return this.db.execute(
      `UPDATE documents SET title=?,body=?,cover=COALESCE(?,cover),updated=?,version=version+1
 WHERE id=? AND version=? AND (owner=? OR EXISTS (
 SELECT 1 FROM grants WHERE doc=documents.id AND person=? AND role='editor'))`,
      draft.title,
      draft.body,
      draft.cover ?? null,
      Date.now(),
      id,
      version,
      actor,
      actor,
    );
  }
  async share(id: string, person: string, role: Grant["role"] | "remove") {
    if (role === "remove")
      await this.db.execute("DELETE FROM grants WHERE doc=? AND person=?", id, person);
    else
      await this.db.execute(
        "INSERT OR REPLACE INTO grants(doc,person,role) VALUES(?,?,?)",
        id,
        person,
        role,
      );
    return this.db.query<Grant>(grantFields, id);
  }
}
