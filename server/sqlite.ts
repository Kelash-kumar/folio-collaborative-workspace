import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "./repository.ts";
export function sqlite(file: string) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000");
  const migrations = new URL("../drizzle/", import.meta.url);
  db.exec("CREATE TABLE IF NOT EXISTS schema_versions(name TEXT PRIMARY KEY)");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const name of readdirSync(migrations)
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      if (db.prepare("SELECT 1 FROM schema_versions WHERE name=?").get(name)) continue;
      // Existing demo databases predate migration tracking.
      const legacy =
        name.startsWith("0000_") &&
        db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='documents'").get();
      if (!legacy) db.exec(readFileSync(new URL(name, migrations), "utf8"));
      db.prepare("INSERT INTO schema_versions VALUES(?)").run(name);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  const cache = new Map<string, ReturnType<typeof db.prepare>>();
  function prepare(sql: string) {
    let stmt = cache.get(sql);
    if (!stmt) {
      stmt = db.prepare(sql);
      cache.set(sql, stmt);
    }
    return stmt;
  }
  const database: Database = {
    async query<T>(sql: string, ...args: (string | number)[]) {
      return prepare(sql).all(...args) as T[];
    },
    async execute(sql, ...args) {
      return Number(prepare(sql).run(...args).changes);
    },
    async batch(entries: Statement[]) {
      db.exec("BEGIN IMMEDIATE");
      try {
        for (const { sql, values } of entries) prepare(sql).run(...values);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return { database, close: () => db.close() };
}
