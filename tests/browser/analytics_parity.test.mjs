import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";

browserTest(
  "Analytics displays every group metric and coverage",
  async ({ page, baseURL, width }) => {
    await applicationApi(page);
    const values = {
      requests: 0,
      input_tokens: 11,
      output_tokens: null,
      total_tokens: 13,
      cached_tokens: 0,
      thinking_tokens: 15,
    };
    await page.route("**/analytics/usage*", (route) =>
      route.fulfill({
        json: {
          totals: { ...values, reported_requests: 0, unreported_requests: null },
          by_model: [{ model: "Synthetic model", ...values }],
          by_tool: [{ tool: "Synthetic tool", ...values }],
          by_date: [{ date: "2026-01-01", ...values }],
          by_profile: [{ profile_name: "Synthetic profile", ...values }],
        },
      }),
    );
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByText("Synthetic response", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
    await dialog.getByRole("tab", { name: "Аналитика", exact: true }).click();
    await dialog.getByText(/С данными: 0; без счётчика: Нет данных/).waitFor();
    const tabs = dialog.getByRole("tablist", { name: "Разделы аналитики" });
    for (const [label, name] of [
      ["Модели", "Synthetic model"],
      ["Инструменты", "Synthetic tool"],
      ["Даты (UTC)", "2026-01-01"],
      ["Профили", "Synthetic profile"],
    ]) {
      await tabs
        .getByRole("tab", { name: new RegExp(`^${label.replace(/[()]/g, "\\$&")}`) })
        .click();
      const table = dialog.getByRole("table");
      assert.equal(await table.locator("tbody th").first().textContent(), name);
      assert.deepEqual(await table.locator("tbody tr").first().locator("td").allTextContents(), [
        "0",
        "11",
        "Нет данных",
        "13",
        "0",
        "15",
      ]);
      assert.deepEqual(await table.locator("thead th").allTextContents(), [
        "Название",
        "Вызовы",
        "Входные токены",
        "Выходные токены",
        "Всего токенов",
        "Кэш",
        "Thinking",
      ]);
      if (width === 390) {
        const region = dialog.getByRole("region", { name: `Таблица: ${label}` });
        assert.equal(await region.evaluate((el) => el.scrollWidth > el.clientWidth), true);
        await region.evaluate((el) => {
          el.scrollLeft = el.scrollWidth;
        });
        assert(await region.evaluate((el) => el.scrollLeft > 0));
      }
    }
    await tabs.getByRole("tab", { name: "Все разделы" }).click();
    assert.equal(await dialog.getByRole("table").count(), 4);
  },
);
