import { chromium } from "playwright";
import { testWriting } from "./writing.browser.ts";
import { createApp } from "../server/app.ts";
import { once } from "node:events";
import assert from "node:assert/strict";
const app = createApp(":memory:");
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert(address && typeof address !== "string");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  ignoreDefaultArgs: ["--hide-scrollbars"],
});
try {
  const library = await browser.newPage({
    viewport: { width: 1366, height: 850 },
  });
  await library.goto("http://127.0.0.1:" + address.port);
  await library.getByRole("button", { name: "Open Design principles" }).waitFor();
  assert.equal(await library.locator(".library-item").count(), 4);
  await library.getByRole("button", { name: "Star Design principles" }).click();
  await library.getByRole("button", { name: "Starred", exact: true }).click();
  await library.getByRole("heading", { name: "Starred" }).waitFor();
  assert.equal(await library.locator(".library-item").count(), 1);
  await library.getByTitle("List view").click();
  await library.reload();
  await library.locator(".results.list").waitFor();
  await library.getByRole("button", { name: "Shared with me", exact: true }).click();
  await library.getByRole("button", { name: "Open Research notes" }).waitFor();
  await library.getByRole("button", { name: "More actions for Research notes" }).click();
  assert.equal(await library.getByRole("button", { name: "Rename", exact: true }).count(), 0);
  await library.keyboard.press("Escape");
  await library.getByRole("button", { name: "All documents", exact: true }).click();
  await library.getByLabel("Filter documents").fill("no such document");
  await library.getByRole("heading", { name: "No matches" }).waitFor();
  await library.getByRole("button", { name: "Clear search" }).first().click();
  await library.getByTitle("Grid view").click();
  await library.close();
  const page = await browser.newPage({ deviceScaleFactor: 1.25 });
  page.setDefaultTimeout(6000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const title = page.getByLabel("Document title");
  async function assertTitleFits() {
    const layout = await title.evaluate(async (el) => {
      if (!(el instanceof HTMLTextAreaElement)) throw Error("Missing title field");
      await document.fonts.ready;
      return {
        scrollbar: el.offsetWidth - el.clientWidth,
        overflow: el.scrollHeight - el.clientHeight,
        offset: el.scrollTop,
        height: el.clientHeight,
      };
    });
    assert.equal(layout.scrollbar, 0, "Title should have no scrollbar");
    assert.equal(layout.overflow, 0, "All title lines must fit");
    assert.equal(layout.offset, 0, "The title must start at the first line");
    return layout.height;
  }
  const body = page.getByLabel("Document body");
  await page.goto("http://127.0.0.1:" + address.port + "/#/doc/example-3");
  await body.waitFor();

  await page.getByTitle("Dark mode").click();
  await page.reload();
  await page.getByTitle("Light mode").click();
  await button("Settings").click();
  await button("Violet").click();
  await button("System").click();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.locator('html[data-theme="dark"]').waitFor();
  await page.getByLabel("Default body font").selectOption("Manrope");
  await page.getByLabel("Size", { exact: true }).selectOption("18");
  await button("Done").click();
  await page.reload();
  await body.waitFor();
  assert.match(await body.evaluate((el) => getComputedStyle(el).fontFamily), /Manrope/);
  assert.equal(await body.evaluate((el) => getComputedStyle(el).fontSize), "18px");
  await button("Settings").click();
  assert.equal(await button("Violet").getAttribute("aria-pressed"), "true");
  await button("Reset defaults").click();
  await button("Done").click();
  await page.getByTitle("Focus mode", { exact: true }).click();
  assert.equal(await page.locator("aside").count(), 0);
  assert.equal(await page.getByRole("toolbar").isVisible(), false);
  await page.keyboard.press("Escape");
  await page.locator("aside").waitFor();
  await button("Document outline").click();
  await page.locator(".popover").getByText("Next steps").click();
  await page.waitForFunction(() => document.querySelector(".canvas")!.scrollTop > 0);
  await button("Zoom in").click();
  await button("110%").click();
  await button("100%").waitFor();
  const download = page.waitForEvent("download");
  await button("Download text").click();
  assert.equal((await download).suggestedFilename(), "Product launch brief.txt");
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator("aside").isVisible(), false);
  assert.equal(await page.locator(".print-title").isVisible(), true);
  await page.emulateMedia({ media: "screen", reducedMotion: "reduce" });
  await page.locator("aside").getByText("Research notes").click();
  await page.getByText("View only", { exact: true }).waitFor();
  await assertTitleFits();
  await page.setViewportSize({ width: 390, height: 844 });
  await assertTitleFits();
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Search documents").fill("design");
  await page.keyboard.press("Enter");
  await page.locator("textarea.title").filter({ hasText: "Design principles" }).waitFor();
  let lists = 0;
  page.on("request", (req) => {
    if (req.method() === "GET" && req.url().endsWith("/api/documents")) lists++;
  });
  await button("New document").click();
  await page.locator("textarea.title").filter({ hasText: "Untitled document" }).waitFor();
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (const zoom of [80, 100, 150]) {
      await page.getByTitle("Reset zoom").click();
      for (let step = 0; step < Math.abs(zoom - 100) / 10; step++)
        await button(zoom > 100 ? "Zoom in" : "Zoom out").click();
      await button(zoom + "%").waitFor();
      await title.fill("Research notes");
      const short = await assertTitleFits();
      for (const value of ["Research notes ".repeat(8).trim(), "W".repeat(120)]) {
        await title.fill(value);
        assert((await assertTitleFits()) > short, "Long titles should wrap");
      }
      await title.fill("Research notes");
      assert.equal(await assertTitleFits(), short, "Shortening restores the original height");
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByTitle("Reset zoom").click();
  await title.fill("Roadmap");
  await title.press("Enter");
  await button("Bold").click();
  await page.keyboard.type("Release one");
  await page.keyboard.press("Control+a");
  await page.getByLabel("Font family").selectOption("JetBrains Mono");
  await body.locator('span[data-font="JetBrains Mono"]').waitFor();
  await page.getByText("Saved", { exact: true }).waitFor();
  await title.fill("Roadmap revised");
  await page.locator("aside").getByText("Weekly team sync").click();
  await page.locator("textarea.title").filter({ hasText: "Weekly team sync" }).waitFor();
  await page.locator("aside").getByText("Roadmap revised").click();
  await body.locator("strong").waitFor();
  assert.equal(lists, 0, "opening and creating documents should not refetch the library");
  await page.reload();
  await body.locator("strong").waitFor();
  assert.equal(await title.inputValue(), "Roadmap revised");
  assert.equal(await body.locator('span[data-font="JetBrains Mono"]').textContent(), "Release one");
  await button("Share").click();
  await page.getByLabel("Leo Park access").selectOption("viewer");
  await page
    .locator('select[aria-label="Leo Park access"] option:checked[value="viewer"]')
    .waitFor({ state: "attached" });
  await page.getByTitle("Close", { exact: true }).click();
  await page.getByTitle("Switch account").click();
  await page.getByRole("dialog").getByText("Leo Park").click();
  await page.getByText("View only", { exact: true }).waitFor();
  assert.equal(await body.getAttribute("contenteditable"), "false");
  assert.equal(await body.locator('span[data-font="JetBrains Mono"]').textContent(), "Release one");
  await button("Import file").click();
  const file = page.locator("input[type=file]");
  await file.setInputFiles({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("abc"),
  });
  await page.getByRole("alert").waitFor();
  await file.setInputFiles({
    name: "Idea.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("<em>literal</em>"),
  });
  await page.getByText("<em>literal</em>", { exact: true }).waitFor();
  assert.equal(await title.inputValue(), "Idea");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTitle("Toggle sidebar").click();
  await button("Shared with me").click();
  await button("Open Roadmap revised").click();
  await body.locator("strong").waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await testWriting(browser, "http://127.0.0.1:" + address.port);
  console.log("Browser checks passed");
} finally {
  await browser.close();
  server.close();
  app.locals.close();
}
