import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";
const choice = (page) => page.getByRole("combobox", { name: "Long choice", exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function start(page, baseURL) {
  await page.goto(`${baseURL}/tests/browser/fixtures/select.html`);
  await choice(page).scrollIntoViewIfNeeded();
}
async function focused(locator) {
  assert(await locator.evaluate((el) => el === document.activeElement));
}
const scroll = (page) =>
  page.evaluate(() => [scrollX, scrollY, document.querySelector("[data-select-scroll]").scrollTop]);
async function bounds(page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('[role="listbox"]');
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      r.left >= 7 &&
      r.right <= innerWidth - 7 &&
      r.top >= 7 &&
      r.bottom <= innerHeight - 7
    );
  });
}

browserTest(
  "Select portal dismisses without stealing outside/Tab focus and commits once",
  async ({ page, baseURL }) => {
    await start(page, baseURL);
    const combo = choice(page);
    await combo.press("ArrowDown");
    const list = page.getByRole("listbox", { name: "Long choice", exact: true });
    await list.waitFor();
    assert.equal(await combo.getAttribute("aria-controls"), await list.getAttribute("id"));
    const activeId = await combo.getAttribute("aria-activedescendant");
    assert.equal(await page.locator(`[id="${activeId}"]`).textContent(), "Synthetic option 02");
    await combo.press("Enter");
    assert.equal(await list.count(), 0);
    await focused(combo);
    assert.equal(await combo.getAttribute("title"), "Synthetic option 02");
    assert.equal(await page.getByLabel("Change calls", { exact: true }).textContent(), "1");
    await combo.click();
    await combo.press("Escape");
    assert.equal(await list.count(), 0);
    await focused(combo);
    await combo.click();
    await combo.press("Tab");
    assert.equal(await list.count(), 0);
    await focused(button(page, "Next action"));
    await combo.click();
    await button(page, "Outside action").click();
    assert.equal(await list.count(), 0);
    await focused(button(page, "Outside action"));
    await combo.click();
    await page.getByRole("option", { name: "Synthetic option 04", exact: true }).click();
    await focused(combo);
    assert.equal(await page.getByLabel("Selected value", { exact: true }).textContent(), "item-4");
    assert.equal(await page.getByLabel("Change calls", { exact: true }).textContent(), "2");
    assert.equal(await page.getByLabel("Submit calls", { exact: true }).textContent(), "0");
    const sentinel = page.locator("[data-unscoped]");
    assert.notEqual(await sentinel.evaluate((el) => getComputedStyle(el).display), "inline-flex");
  },
);

browserTest(
  "Select scroll stays inside portal and geometry follows viewport/anchor",
  async ({ page, baseURL, width }) => {
    await start(page, baseURL);
    const combo = choice(page);
    await combo.focus();
    const before = await scroll(page);
    await combo.press("End");
    await bounds(page);
    const list = page.getByRole("listbox");
    assert(await list.evaluate((el) => el.scrollTop > 0));
    assert.deepEqual(await scroll(page), before);
    assert((await list.boundingBox()).y < (await combo.boundingBox()).y);
    const previous = await list.boundingBox();
    await page.locator("[data-select-scroll]").evaluate((el) => {
      el.scrollTop += 12;
    });
    await page.waitForFunction(
      (y) => Math.abs(document.querySelector('[role="listbox"]').getBoundingClientRect().y - y) > 5,
      previous.y,
    );
    await bounds(page);
    await page.setViewportSize({ width: width === 1200 ? 390 : 1200, height: 650 });
    await bounds(page);
    await combo.press("Home");
    assert(
      await list.evaluate((el) => {
        const first = el.querySelector('[role="option"]');
        const box = first.getBoundingClientRect(),
          viewport = el.getBoundingClientRect();
        return box.top >= viewport.top && box.bottom <= viewport.bottom;
      }),
    );
    await page.locator("[data-select-scroll]").evaluate((el) => {
      el.scrollTop = 0;
    });
    await list.waitFor({ state: "detached" });
    assert.equal(await combo.getAttribute("aria-expanded"), "false");
  },
);

browserTest(
  "Select closes on disabled updates and preserves active identity after removal",
  async ({ page, baseURL }) => {
    await start(page, baseURL);
    const combo = choice(page),
      list = page.getByRole("listbox");
    await combo.press("End");
    await button(page, "Remove active option").evaluate((el) => el.click());
    await list.waitFor();
    const activeId = await combo.getAttribute("aria-activedescendant");
    assert.equal(await page.locator(`[id="${activeId}"]`).textContent(), "Synthetic option 00");
    await combo.press("End");
    await combo.press("Enter");
    assert.equal(await combo.getAttribute("title"), "Synthetic option 22");
    await combo.click();
    await button(page, "Toggle disabled").evaluate((el) => el.click());
    await list.waitFor({ state: "detached" });
    assert(await combo.isDisabled());
    await button(page, "Toggle disabled").click();
    await combo.click();
    await button(page, "Toggle fieldset").evaluate((el) => el.click());
    await list.waitFor({ state: "detached" });
    assert(await combo.isDisabled());
    await button(page, "Toggle fieldset").click();
    await combo.click();
    await button(page, "Disable options").evaluate((el) => el.click());
    await list.waitFor({ state: "detached" });
    assert(await combo.isDisabled());
    assert.equal(await page.getByLabel("Change calls", { exact: true }).textContent(), "1");
  },
);

browserTest(
  "Settings Select portal preserves dialog and focus through Escape, selection and outside click",
  async ({ page, baseURL }) => {
    const api = await applicationApi(page);
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByText("Synthetic response", { exact: true }).waitFor();
    await button(page, "Открыть настройки").click();
    const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
    await dialog.getByRole("tab", { name: "Аналитика", exact: true }).click();
    await dialog.getByText("Аналитика обновлена.", { exact: true }).waitFor();
    const combo = dialog.getByRole("combobox", { name: "Область", exact: true });
    await combo.click();
    const list = page.getByRole("listbox", { name: "Область", exact: true });
    await list.waitFor();
    await bounds(page);
    assert(await list.evaluate((el) => el.parentElement === document.body));
    await combo.press("Escape");
    await list.waitFor({ state: "detached" });
    assert(await dialog.isVisible());
    await focused(combo);
    await combo.click();
    const filtered = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/analytics/usage" &&
        new URL(r.url()).searchParams.get("profile_id") === "7001",
    );
    await page.getByRole("option", { name: "Synthetic Alpha", exact: true }).click();
    await filtered;
    await dialog.getByText("Аналитика обновлена.", { exact: true }).waitFor();
    await focused(combo);
    assert.equal(await combo.getAttribute("title"), "Synthetic Alpha");
    await combo.click();
    const date = dialog.locator('input[type="date"]').first();
    await date.click();
    await list.waitFor({ state: "detached" });
    await focused(date);
    assert(await dialog.isVisible());
    assert.deepEqual(api.unexpected, []);
  },
);
