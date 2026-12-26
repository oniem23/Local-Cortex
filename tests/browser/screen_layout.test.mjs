import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";

const long = "Synthetic long item name ".repeat(12) + "unbroken".repeat(30);
const items = Array.from({ length: 30 }, (_, i) => ({
  id: `synthetic-${i}`,
  name: `${long}${i}`,
  text: long,
  preview: `${long}${i}`,
  title: `${long}${i}`,
  source_id: `synthetic-${i}`,
}));
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function start(page, baseURL) {
  const api = await applicationApi(page);
  await page.route("**/transcripts?*", (route) => route.fulfill({ json: { transcripts: items } }));
  await page.route("**/tts/health", (route) => route.fulfill({ json: { status: "ok" } }));
  await page.route("**/tts/history", (route) => route.fulfill({ json: { items } }));
  await page.route("**/rag/status?*", (route) =>
    route.fulfill({ json: { file_count: 0, files: [], contexts: items, stats: {} } }),
  );
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic response", { exact: true }).waitFor();
  return api;
}
async function geometry(dialog, width) {
  const box = await dialog.boundingBox();
  assert(box && box.width > 200 && box.width <= width + 1, `dialog width ${box?.width}`);
  const buttons = await dialog.locator('button:visible:not([role="tab"])').evaluateAll((nodes) =>
    nodes.map((node) => {
      const r = node.getBoundingClientRect();
      return {
        width: r.width,
        height: r.height,
        left: r.left,
        right: r.right,
        text: node.textContent?.trim(),
      };
    }),
  );
  assert(buttons.length);
  const content = dialog.locator("[data-window-content]");
  const horizontal = await content.evaluate((el) => ({
    scroll: el.scrollWidth,
    client: el.clientWidth,
  }));
  assert(horizontal.scroll <= horizontal.client + 1, JSON.stringify(horizontal));
  for (const b of buttons)
    assert(
      b.width >= 20 && b.height >= 20 && b.left >= box.x - 1 && b.right <= box.x + box.width + 1,
      JSON.stringify(b),
    );
}
async function scrollList(list) {
  const moved = await list.evaluate((el) => {
    const candidates = [
      el,
      ...(function* () {
        for (let parent = el.parentElement; parent; parent = parent.parentElement) {
          yield parent;
          if (parent.getAttribute("role") === "dialog") break;
        }
      })(),
    ];
    const scroller = candidates.find(
      (node) =>
        node.scrollHeight > node.clientHeight + 10 &&
        ["auto", "scroll"].includes(getComputedStyle(node).overflowY),
    );
    if (!scroller) return false;
    const before = scroller.scrollTop;
    scroller.scrollTop = scroller.scrollHeight;
    return scroller.scrollTop > before;
  });
  assert(moved, "Long list must have a working scroll container");
}
async function openTool(page, name) {
  await button(page, "Открыть меню действий").click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}
browserTest("ASR long history and fullscreen layout", async ({ page, baseURL, width }) => {
  await start(page, baseURL);
  await openTool(page, "Транскрибировать");
  const dialog = page.getByRole("dialog", { name: "ASR Studio", exact: true });
  await dialog
    .getByText(/Synthetic long item name/)
    .first()
    .waitFor();
  assert.equal(
    await dialog.locator('[data-tool-history] [class*="tool-history__item"]').count(),
    30,
  );
  await geometry(dialog, width);
  const bounds = await dialog.boundingBox();
  assert.deepEqual([bounds.x, bounds.y, bounds.width, bounds.height], [0, 0, width, 900]);
  const actions = await dialog
    .locator("[data-window-actions] button")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
  assert.equal(actions[0], actions[1]);
  assert(actions[0] >= 32);
  const history = dialog.locator("[data-tool-history]");
  await scrollList(history.locator('[class*="tool-history__item"]').last());
  const editor = dialog.getByRole("textbox", { name: "Транскрипт", exact: true });
  await editor.fill(long.repeat(10));
  assert.equal(await editor.inputValue(), long.repeat(10));
});
browserTest("TTS long history and fullscreen layout", async ({ page, baseURL, width }) => {
  await start(page, baseURL);
  await openTool(page, "Озвучить");
  const dialog = page.getByRole("dialog", { name: "TTS Studio", exact: true });
  await dialog
    .getByText(/Synthetic long item name/)
    .first()
    .waitFor();
  assert.equal(
    await dialog.getByRole("button", { name: "Удалить запись озвучивания" }).count(),
    30,
  );
  await geometry(dialog, width);
  const bounds = await dialog.boundingBox();
  assert.deepEqual([bounds.x, bounds.y, bounds.width, bounds.height], [0, 0, width, 900]);
  const actions = await dialog
    .locator("[data-window-actions] button")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
  assert.equal(actions[0], actions[1]);
  assert(actions[0] >= 32);
  await scrollList(dialog.getByRole("button", { name: "Удалить запись озвучивания" }).last());
});
browserTest("RAG long context list layout", async ({ page, baseURL, width }) => {
  await start(page, baseURL);
  await button(page, "Открыть RAG").click();
  const dialog = page.getByRole("dialog", { name: "Знания / RAG", exact: true });
  await dialog
    .getByText(/Synthetic long item name/)
    .first()
    .waitFor();
  assert.equal(await dialog.getByRole("button", { name: "Удалить контекст" }).count(), 30);
  await geometry(dialog, width);
  await scrollList(dialog.getByRole("button", { name: "Удалить контекст" }).last());
});
browserTest("Settings and analytics long table layout", async ({ page, baseURL, width }) => {
  await start(page, baseURL);
  await page.route("**/analytics/usage*", (route) =>
    route.fulfill({
      json: {
        totals: { requests: 30, total_tokens: 300 },
        by_model: items.map((item) => ({ model: item.name, requests: 1, total_tokens: 10 })),
        by_tool: [],
        by_date: [],
        by_profile: [],
      },
    }),
  );
  await button(page, "Открыть настройки").click();
  const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
  await geometry(dialog, width);
  await dialog.getByRole("tab", { name: "Аналитика", exact: true }).click();
  await dialog.getByText("Аналитика обновлена.", { exact: true }).waitFor();
  await dialog.getByRole("tab", { name: /Модели/ }).click();
  await dialog
    .getByText(/Synthetic long item name/)
    .first()
    .waitFor();
  const table = dialog.getByRole("table").first();
  assert.equal(await table.getByRole("row").count(), 31);
  await geometry(dialog, width);
  await scrollList(table.getByRole("row").last());
});
