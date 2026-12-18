import type { D1Database } from "@cloudflare/workers-types";
import { Documents, type Database } from "../server/repository.ts";
import { failure, handleDocuments, requestLimit } from "../server/api.ts";
import { initialize } from "../server/seed.ts";
import { check } from "../server/validation.ts";
declare const ASSETS: Record<string, [string, string]>;
const decoded = new Map<string, Uint8Array<ArrayBuffer>>();
function bytes(path: string, data: string) {
  let value = decoded.get(path);
  if (!value) {
    const binary = atob(data);
    value = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) value[i] = binary.charCodeAt(i);
    decoded.set(path, value);
  }
  return value;
}
function connect(db: D1Database): Database {
  return {
    async query<T>(sql: string, ...args: (string | number)[]) {
      const stmt = db.prepare(sql);
      return (await (args.length ? stmt.bind(...args) : stmt).all<T>()).results;
    },
    async execute(sql, ...args) {
      return (
        await db
          .prepare(sql)
          .bind(...args)
          .run()
      ).meta.changes;
    },
    async batch(entries) {
      await db.batch(entries.map(({ sql, values }) => db.prepare(sql).bind(...values)));
    },
  };
}
const json = ({ status, data }: { status: number; data: unknown }) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
let initialized = false;
export default {
  async fetch(req: Request, env: { DB: D1Database }) {
    try {
      const path = new URL(req.url).pathname;
      const asset = ASSETS[path === "/" ? "/index.html" : path];
      if (asset) {
        const [mime, data] = asset;
        return new Response(bytes(path, data), {
          headers: {
            "Content-Type": mime,
            "Cache-Control": path.startsWith("/assets/")
              ? "public,max-age=31536000,immutable"
              : "no-cache",
          },
        });
      }
      check(path.startsWith("/api/documents"), 404, "Not found.");
      check(
        Number(req.headers.get("content-length") || 0) <= requestLimit,
        413,
        "Request too large.",
      );
      const body = req.method === "GET" ? undefined : await req.json().catch(() => null);
      const db = connect(env.DB);
      if (!initialized) {
        await initialize(db);
        initialized = true;
      }
      return json(
        await handleDocuments(new Documents(db), {
          method: req.method,
          path,
          actor: req.headers.get("X-User"),
          body,
        }),
      );
    } catch (e) {
      return json(failure(e));
    }
  },
};
