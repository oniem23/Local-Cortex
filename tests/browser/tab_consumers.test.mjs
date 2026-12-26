import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";

// Settings and analytics deliberately share one dynamic panel host; ASR retains
// separate hidden panels. Check the active label in both ownership models.
async function links(list) {
  const rows = await list.getByRole("tab").evaluateAll((tabs) =>
    tabs.map((tab) => {
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      return {
        id: tab.id,
        selected: tab.getAttribute("aria-selected") === "true",
        index: tab.tabIndex,
        panel: panel?.id,
        role: panel?.getAttribute("role"),
        label: panel?.getAttribute("aria-labelledby"),
        hidden: panel?.hidden,
      };
    }),
  );
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  assert.equal(rows.filter((r) => r.index === 0).length, 1);
  assert.equal(rows.filter((r) => r.selected).length, 1);
  const separatePanels = new Set(rows.map((r) => r.panel)).size === rows.length;
  for (const row of rows) {
    assert(row.id);
    assert(row.panel);
    assert.equal(row.role, "tabpanel");
    assert.equal(row.index, row.selected ? 0 : -1);
    if (separatePanels) {
      assert.equal(row.label, row.id);
      assert.equal(row.hidden, !row.selected);
    }
    if (row.selected) {
      assert.equal(row.label, row.id);
      assert.equal(row.hidden, false);
    }
  }
  return rows.map((r) => r.id);
}
const selected = (list) => list.getByRole("tab", { selected: true });
async function key(page, list, key, name) {
  await page.keyboard.press(key);
  assert.equal(await selected(list).textContent(), name);
  assert(await selected(list).evaluate((el) => el === document.activeElement));
  await links(list);
}
async function app(page, baseURL) {
  const api = await applicationApi(page);
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic response", { exact: true }).waitFor();
  return api;
}

browserTest(
  "Settings and analytics keep accessible selection through keyboard, refresh and resize",
  async ({ page, baseURL, width }) => {
    const api = await app(page, baseURL);
    await page.route("**/analytics/usage*", (route) =>
      route.fulfill({
        json: {
          totals: { requests: 3, total_tokens: 30 },
          by_model: [{ model: "Synthetic model", requests: 1, total_tokens: 10 }],
          by_tool: [{ tool: "Synthetic tool", requests: 2, total_tokens: 20 }],
          by_date: [{ date: "2026-01-01", requests: 3, total_tokens: 30 }],
          by_profile: [{ profile_id: 7001, requests: 3, total_tokens: 30 }],
        },
      }),
    );
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
    const tabs = settings.getByRole("tablist", { name: "Разделы настроек", exact: true });
    const ids = await links(tabs);
    await selected(tabs).focus();
    const scroll = await page.evaluate(() => [scrollX, scrollY]);
    await key(page, tabs, "End", "Система");
    if (width === 390) {
      assert(await tabs.evaluate((el) => el.scrollWidth > el.clientWidth && el.scrollLeft > 0));
    }
    await key(page, tabs, "ArrowRight", "Профиль");
    await key(page, tabs, "ArrowLeft", "Система");
    await key(page, tabs, "Home", "Профиль");
    assert.deepEqual(await page.evaluate(() => [scrollX, scrollY]), scroll);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "react-settings-content");
    assert.deepEqual(await links(tabs), ids);
    await tabs.getByRole("tab", { name: "Аналитика", exact: true }).click();
    await settings.getByText("Аналитика обновлена.", { exact: true }).waitFor();
    const analytics = settings.getByRole("tablist", { name: "Разделы аналитики", exact: true });
    const analyticsIds = await links(analytics);
    assert.equal(
      await analytics.getAttribute("aria-orientation"),
      width === 1200 ? "vertical" : "horizontal",
    );
    await selected(analytics).focus();
    await key(page, analytics, width === 1200 ? "ArrowDown" : "ArrowRight", "Инструменты1");
    await page.keyboard.press("Tab");
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute("role")),
      "tabpanel",
    );
    await selected(analytics).focus();
    await key(page, analytics, "End", "Все разделы");
    await settings.getByRole("table").first().waitFor();
    assert.equal(await settings.getByRole("table").count(), 4);
    const filtered = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/analytics/usage" &&
        new URL(r.url()).searchParams.get("date_from") === "2026-01-01",
    );
    await settings.locator('input[type="date"]').first().fill("2026-01-01");
    await filtered;
    await settings.getByText("Аналитика обновлена.", { exact: true }).waitFor();
    assert.equal(await selected(analytics).textContent(), "Все разделы");
    const refreshed = page.waitForResponse((r) => new URL(r.url()).pathname === "/analytics/usage");
    await settings.getByRole("button", { name: "Обновить", exact: true }).click();
    await refreshed;
    await settings.getByText("Аналитика обновлена.", { exact: true }).waitFor();
    assert.equal(await selected(analytics).textContent(), "Все разделы");
    await page.setViewportSize({ width: width === 1200 ? 390 : 1200, height: 900 });
    await page.waitForFunction(
      (orientation) =>
        document
          .querySelector('[aria-label="Разделы аналитики"]')
          .getAttribute("aria-orientation") === orientation,
      width === 1200 ? "horizontal" : "vertical",
    );
    assert.equal(await selected(analytics).textContent(), "Все разделы");
    assert.deepEqual(await links(analytics), analyticsIds);
    await selected(analytics).focus();
    await key(page, analytics, width === 1200 ? "ArrowRight" : "ArrowDown", "Модели1");
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "ASR tabs retain draft DOM and stable selection across minimize and reopen",
  async ({ page, baseURL }) => {
    const api = await app(page, baseURL);
    await page.getByRole("button", { name: "Открыть меню действий", exact: true }).click();
    await page.getByRole("menuitem", { name: "Транскрибировать", exact: true }).click();
    const asr = page.getByRole("dialog", { name: "ASR Studio", exact: true });
    const tabs = asr.getByRole("tablist", { name: "Результаты ASR", exact: true });
    const ids = await links(tabs);
    const editor = asr.getByRole("textbox", { name: "Транскрипт", exact: true });
    await editor.fill("Synthetic retained transcript");
    const handle = await editor.elementHandle();
    await tabs.getByRole("tab", { name: "Текст", exact: true }).focus();
    await key(page, tabs, "End", "Роли");
    assert.equal(await asr.getByRole("tabpanel").count(), 1);
    assert.equal(await asr.getByRole("tabpanel", { includeHidden: true }).count(), 4);
    await page.keyboard.press("Tab");
    assert.equal(
      await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
      "Поиск в транскрипте",
    );
    await selected(tabs).focus();
    await key(page, tabs, "ArrowRight", "Текст");
    assert.equal(await editor.inputValue(), "Synthetic retained transcript");
    assert(await handle.evaluate((el) => el.isConnected));
    assert(await editor.evaluate((el, original) => el === original, handle));
    await key(page, tabs, "ArrowLeft", "Роли");
    await key(page, tabs, "Home", "Текст");
    await tabs.getByRole("tab", { name: "Задачи", exact: true }).click();
    await asr.getByRole("button", { name: "Свернуть", exact: true }).click();
    await asr.waitFor({ state: "hidden" });
    const dock = page.getByRole("navigation", { name: "Инструменты", exact: true });
    if (!(await dock.isVisible()))
      await page.getByRole("button", { name: "Открыть список диалогов", exact: true }).click();
    await dock.getByRole("button", { name: /ASR Studio/ }).click();
    await asr.waitFor();
    assert.equal(await selected(tabs).textContent(), "Задачи");
    assert.deepEqual(await links(tabs), ids);
    await tabs.getByRole("tab", { name: "Текст", exact: true }).click();
    assert.equal(await editor.inputValue(), "Synthetic retained transcript");
    assert(await editor.evaluate((el, original) => el === original, handle));
    assert.deepEqual(api.unexpected, []);
  },
);
