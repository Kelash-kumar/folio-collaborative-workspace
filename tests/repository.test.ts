import { test } from "node:test";
import assert from "node:assert/strict";
import { sqlite } from "../server/sqlite.ts";
import { Documents } from "../server/repository.ts";
import { handleDocuments } from "../server/api.ts";
import { initialize } from "../server/seed.ts";
test("successful reads and saves each require one database statement", async (t) => {
  const { database, close } = sqlite(":memory:");
  t.after(close);
  await initialize(database);
  const calls: string[] = [];
  const repo = new Documents({
    ...database,
    query(sql, ...args) {
      calls.push("read");
      return database.query(sql, ...args);
    },
    execute(sql, ...args) {
      calls.push("write");
      return database.execute(sql, ...args);
    },
  });
  const doc = await repo.get("example-3", "leo");
  assert(doc);
  assert.equal(doc.role, "editor");
  assert.deepEqual(doc.grants, [{ person: "leo", role: "editor" }]);
  await handleDocuments(repo, {
    method: "PUT",
    actor: "leo",
    path: "/api/documents/" + doc.id,
    body: doc,
  });
  assert.deepEqual(calls, ["read", "write"]);
});
test("owner cannot self-grant or invent a role and summaries omit bodies", async (t) => {
  const { database, close } = sqlite(":memory:");
  t.after(close);
  await initialize(database);
  const repo = new Documents(database);
  const [doc] = await repo.list("maya");
  assert(!("body" in doc));
  for (const body of [
    { person: "maya", role: "editor" },
    { person: "leo", role: "owner" },
    { person: "unknown", role: "viewer" },
  ]) {
    await assert.rejects(
      handleDocuments(repo, {
        method: "PUT",
        actor: "maya",
        path: "/api/documents/" + doc.id + "/access",
        body,
      }),
      { status: 400 },
    );
  }
  assert.equal(await repo.role(doc.id, "leo"), "editor");
});
