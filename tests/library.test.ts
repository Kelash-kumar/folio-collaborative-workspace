import { test } from "node:test";
import assert from "node:assert/strict";
import { address, route, selectDocuments } from "../src/libraryModel.ts";
import type { Summary } from "../types.ts";

const docs: Summary[] = [
  { id: "a", title: "Plan 10", owner: "maya", role: "owner", updated: 10, cover: 0 },
  { id: "b", title: "Plan 2", owner: "leo", role: "viewer", updated: 20, cover: 1 },
  { id: "c", title: "Notes", owner: "nina", role: "editor", updated: 30, cover: 0 },
];
test("collection and document addresses round trip", () => {
  for (const destination of [
    { collection: "shared" },
    { collection: "starred" },
    { id: "example-3" },
  ] as const) {
    assert.deepEqual(route(address(destination)), destination);
  }
  assert.deepEqual(route("#/unknown"), { collection: "all" });
});
test("library filters permissions and sorts without mutating its input", () => {
  const stars = new Set(["a", "c"]);
  const ids = (
    collection: Parameters<typeof selectDocuments>[1],
    query = "",
    sort: Parameters<typeof selectDocuments>[4] = "recent",
  ) => selectDocuments(docs, collection, stars, query, sort).map((doc) => doc.id);
  assert.deepEqual(ids("shared"), ["c", "b"]);
  assert.deepEqual(ids("mine"), ["a"]);
  assert.deepEqual(ids("starred"), ["c", "a"]);
  assert.deepEqual(ids("all", " PLAN ", "az"), ["b", "a"]);
  assert.deepEqual(ids("all", "", "oldest"), ["a", "b", "c"]);
  assert.deepEqual(
    docs.map((doc) => doc.id),
    ["a", "b", "c"],
  );
});
