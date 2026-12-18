import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core";
export const documents = sqliteTable(
  "documents",
  {
    id: text().primaryKey(),
    owner: text().notNull(),
    title: text().notNull(),
    body: text().notNull(),
    updated: integer().notNull(),
    version: integer().default(1).notNull(),
    cover: integer().default(0).notNull(),
  },
  (t) => [index("by_owner").on(t.owner)],
);
export const grants = sqliteTable(
  "grants",
  {
    doc: text()
      .notNull()
      .references(() => documents.id),
    person: text().notNull(),
    role: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.doc, t.person] }), index("by_person").on(t.person)],
);
