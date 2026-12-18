import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import type { Browser } from "playwright";

export async function testWriting(browser: Browser, url: string) {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 850 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const body = page.getByLabel("Document body");
  const title = page.getByLabel("Document title");
  const keys = page.keyboard;
  const saved = () => page.getByText("Saved", { exact: true }).waitFor();
  const insert = async (term: string) => {
    await button("Insert block").click();
    const search = page.getByRole("combobox", {
      name: "Find a block or template",
    });
    await search.fill(term);
    await search.press("Enter");
  };
  try {
    await page.goto(url);
    await button("New document").click();
    await title.fill("Sprint planning");
    await page.getByRole("button", { name: /Meeting notes/ }).click();
    await page.getByLabel("Meeting name").fill("Product sync");
    await page.getByLabel("Date", { exact: true }).fill("2026-12-18");
    await page.getByLabel("Attendees").fill("Maya, Leo");
    await button("Insert meeting notes").click();
    await body.getByText(/Product sync/).waitFor();
    await button("Undo").click();
    await button("Add cover").click();
    await button("Quiet coast").click();
    await page.getByRole("button", { name: /Project brief/ }).click();
    await body.getByText("Milestones").waitFor();
    await button("Undo").click();
    await page.getByRole("button", { name: /Weekly plan/ }).click();
    await body.getByText("Friday reflection").waitFor();
    assert.equal(await body.getByRole("checkbox").count(), 3);
    await button("Undo").click();
    await page.getByRole("group", { name: "Document templates" }).waitFor();
    await button("Redo").click();
    await body.getByText("Friday reflection").waitFor();
    await button("Undo").click();
    await title.press("Enter");
    await page.locator(".tiptap:focus").waitFor();
    await keys.type("See /todo");
    assert.equal(await page.getByRole("listbox", { name: "Insert a block" }).count(), 0);
    await keys.press("Control+a");
    await keys.type("/todo");
    await page.getByRole("option", { name: /To-do list/ }).waitFor();
    await keys.press("Enter");
    await keys.type("Review draft");
    const task = body.getByRole("checkbox").first();
    await task.check();
    await page.getByTitle("All tasks complete").waitFor();
    await keys.press("End");
    await keys.press("Enter");
    await keys.press("Enter");
    await keys.type("/callout");
    await keys.press("ArrowDown");
    await keys.press("Enter");
    await keys.type("Confirm launch date");
    await body.locator("p[data-callout=tip]").waitFor();
    await keys.press("Enter");
    await keys.type("Before Friday");
    await keys.press("Shift+Home");
    await button("Highlight").click();
    await body.locator("mark").waitFor();
    await insert("meeting");
    await body.getByText("Action items").waitFor();
    assert.equal(await body.locator("mark").textContent(), "Before Friday");
    await saved();
    await page.reload();
    await page.locator('img.cover[src="/coast.svg"]').waitFor();
    assert(await task.isChecked());
    assert.equal(await body.locator("p[data-callout=tip]").textContent(), "Confirm launch date");
    assert.equal(await body.locator("mark").textContent(), "Before Friday");
    await page.getByTitle("Jump to first unfinished task").click();
    const pending = page.waitForEvent("download");
    await button("Download text").click();
    const text = await readFile(await (await pending).path(), "utf8");
    assert.match(text, /\[x\] Review draft/);
    assert.match(text, /\[ \] Share notes with the team/);
    await button("Documents").click();
    const card = button("Open Sprint planning");
    await card.waitFor();
    assert.match((await card.locator(".artwork").getAttribute("style")) ?? "", /coast.svg/);
    await button("More actions for Sprint planning").click();
    await button("Make a copy").click();
    await page.locator('img.cover[src="/coast.svg"]').waitFor();
    assert.equal(await title.inputValue(), "Copy of Sprint planning");
    await button("Change cover").click();
    await button("Remove cover").click();
    await button("Add cover").waitFor();
    await saved();
    await page.reload();
    await button("Add cover").waitFor();
    await page.getByTitle("Dark mode").click();
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 760 });
      await button("Insert block").click();
      const menu = page.getByRole("listbox", { name: "Insert a block" });
      await menu.waitFor();
      const rect = await menu.boundingBox();
      assert(rect && rect.x >= 0 && rect.x + rect.width <= width);
      await keys.press("Escape");
      await menu.waitFor({ state: "hidden" });
      assert(await page.locator("footer").evaluate((el) => el.scrollWidth <= el.clientWidth));
    }
    await page.setViewportSize({ width: 1366, height: 850 });
    await button("Share").click();
    await page.getByLabel("Nina Patel access").selectOption("viewer");
    await page
      .locator('select[aria-label="Nina Patel access"] option:checked[value="viewer"]')
      .waitFor({ state: "attached" });
    await page.getByTitle("Close", { exact: true }).click();
    await page.getByTitle("Switch account").click();
    await page.getByRole("dialog").getByText("Nina Patel").click();
    await page.getByText("View only", { exact: true }).waitFor();
    assert.equal(await button("Insert block").count(), 0);
    assert.equal(await button("Add cover").count(), 0);
    assert.equal(await body.getAttribute("contenteditable"), "false");
    await task.click();
    assert(await task.isChecked(), "Viewer clicks cannot change saved tasks");
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
