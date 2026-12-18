import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
async function fixture(file = ":memory:") {
  const app = createApp(file);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  return {
    request: (person: string, path = "", data?: object) =>
      fetch("http://127.0.0.1:" + address.port + "/api/documents" + path, {
        method: data ? (path ? "PUT" : "POST") : "GET",
        headers: { "X-User": person, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    close: () => {
      server.close();
      app.locals.close();
    },
  };
}
const draft = { title: "Plan", body: "<p><strong>Ship</strong></p>" };
test("access changes survive restart and revocation prevents reads and edits", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "folio-"));
  const file = join(folder, "db");
  let service = await fixture(file);
  t.after(() => {
    service.close();
    rmSync(folder, { recursive: true });
  });
  const { id } = await (await service.request("maya", "", draft)).json();
  const path = "/" + id;
  const grant = (role: string) =>
    service.request("maya", path + "/access", { person: "leo", role });
  assert.equal((await service.request("leo", path)).status, 404);
  await grant("viewer");
  service.close();
  service = await fixture(file);
  const read = await (await service.request("leo", path)).json();
  assert.equal(read.body, draft.body);
  assert.equal(read.role, "viewer");
  assert.equal((await service.request("leo", path, read)).status, 403);
  await grant("editor");
  assert.equal(
    (
      await service.request("leo", path + "/access", {
        person: "nina",
        role: "viewer",
      })
    ).status,
    403,
  );
  assert.equal((await service.request("leo", path, { ...read, title: "Revised" })).status, 200);
  assert.equal((await (await service.request("maya", path)).json()).title, "Revised");
  await grant("remove");
  assert.equal((await service.request("leo", path)).status, 404);
  assert.equal((await service.request("leo", path, { ...read, version: 2 })).status, 404);
});
test("concurrent saves cannot overwrite a newer revision", async (t) => {
  const { request, close } = await fixture();
  t.after(close);
  const doc = await (await request("maya", "", draft)).json();
  const statuses = await Promise.all(
    ["a", "b"].map(
      async (title) => (await request("maya", "/" + doc.id, { ...doc, title })).status,
    ),
  );
  assert.deepEqual(statuses.sort(), [200, 409]);
});
test("reject invalid input and strip executable markup", async (t) => {
  const { request, close } = await fixture();
  t.after(close);
  assert.equal((await request("invalid")).status, 401);
  assert.equal((await request("maya", "", { ...draft, title: " " })).status, 400);
  const doc = await (
    await request("maya", "", {
      ...draft,
      body: '<p onclick="bad()">Hi</p><script>alert(1)</script>',
    })
  ).json();
  assert.equal(doc.body, "<p>Hi</p>");
});
test("retain known font names without allowing arbitrary styles", async (t) => {
  const { request, close } = await fixture();
  t.after(close);
  const body =
    '<p><span data-font="Manrope" style="position:fixed">A</span><span data-font="unknown" onclick="bad()">B</span></p>';
  const doc = await (await request("maya", "", { ...draft, body })).json();
  assert.equal(doc.body, '<p><span data-font="Manrope">A</span><span>B</span></p>');
});

test("block content keeps task state and approved callouts without embedding form controls", async (t) => {
  const { request, close } = await fixture();
  t.after(close);
  const body =
    '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><input type="checkbox" checked onclick="bad()"><p>Send review</p></li></ul><p data-callout="warning"><mark style="position:absolute">Flag</mark></p><p data-callout="unsupported">Text</p>';
  const created = await (await request("maya", "", { ...draft, body })).json();
  const saved = await (await request("maya", "/" + created.id)).json();
  assert.equal(
    saved.body,
    '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Send review</p></li></ul><p data-callout="warning"><mark>Flag</mark></p><p>Text</p>',
  );
});

test("covers are validated, revisioned, and preserved by clients that omit them", async (t) => {
  const { request, close } = await fixture();
  t.after(close);
  for (const cover of [-1, 99, 1.5, "2", null]) {
    assert.equal((await request("maya", "", { ...draft, cover })).status, 400);
  }
  const doc = await (await request("maya", "", { ...draft, cover: 2 })).json();
  const path = "/" + doc.id;
  await request("maya", path + "/access", { person: "leo", role: "viewer" });
  assert.equal((await request("leo", path, { ...doc, cover: 1 })).status, 403);
  assert.equal(
    (await request("maya", path, { ...draft, version: 1, title: "Updated" })).status,
    200,
  );
  assert.equal((await (await request("leo", path)).json()).cover, 2);
  assert.equal((await request("maya", path, { ...doc, cover: 3 })).status, 409);
  assert.equal((await request("maya", path, { ...doc, version: 2, cover: 0 })).status, 200);
  const list = await (await request("leo")).json();
  assert.equal(list.find((item: { id: string }) => item.id === doc.id).cover, 0);
});
