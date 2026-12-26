import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
const current = (page) => page.getByRole("tab", { selected: true });
async function links(list) {
  const rows = await list.getByRole("tab").evaluateAll((tabs) =>
    tabs.map((tab) => {
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      return {
        id: tab.id,
        tabIndex: tab.tabIndex,
        selected: tab.getAttribute("aria-selected"),
        panelId: panel?.id,
        label: panel?.getAttribute("aria-labelledby"),
        role: panel?.getAttribute("role"),
      };
    }),
  );
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const row of rows) {
    assert(row.panelId);
    assert.equal(row.label, row.id);
    assert.equal(row.role, "tabpanel");
  }
  assert.equal(rows.filter((row) => row.tabIndex === 0).length, 1);
  return rows;
}
const scrollState = (page) =>
  page.evaluate(() => ({
    x: scrollX,
    y: scrollY,
    parent: document.querySelector("[data-r4-scroll]").scrollTop,
  }));

browserTest(
  "Horizontal Tabs keep linked panels and scroll only the strip",
  async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/tabs.html`);
    const list = page.getByRole("tablist", { name: "Long fixture tabs", exact: true });
    const ids = (await links(list)).map((row) => row.id);
    const draft = page.getByRole("textbox", { name: "Draft item-0", exact: true });
    await draft.fill("Synthetic retained draft");
    const handle = await draft.elementHandle();
    await current(page).focus();
    const before = await scrollState(page);
    await current(page).press("ArrowRight");
    assert.equal(await current(page).textContent(), "Synthetic section 2");
    assert.equal(await page.getByLabel("Change calls", { exact: true }).textContent(), "1");
    assert(await current(page).evaluate((el) => el === document.activeElement));
    await links(list);
    await current(page).press("End");
    assert.equal(await current(page).textContent(), "Synthetic section 7");
    assert(await list.evaluate((el) => el.scrollLeft > 0));
    assert.deepEqual(await scrollState(page), before);
    await current(page).press("ArrowRight");
    assert.equal(await current(page).textContent(), "Synthetic section 0");
    assert.equal(await draft.inputValue(), "Synthetic retained draft");
    assert(await handle.evaluate((el) => el.isConnected));
    assert.deepEqual(
      (await links(list)).map((row) => row.id),
      ids,
    );
    await current(page).press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "r4-panel-0");
    await page.getByRole("button", { name: "Refresh fixture", exact: true }).click();
    assert.equal(await current(page).textContent(), "Synthetic section 0");
    assert.equal(await draft.inputValue(), "Synthetic retained draft");
    assert.equal(await page.getByLabel("Submit calls", { exact: true }).textContent(), "0");
  },
);

browserTest(
  "Vertical Tabs handle disabled/removal and controlled fallback without implicit selection",
  async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/tabs.html`);
    await page.getByRole("button", { name: "Change orientation", exact: true }).click();
    const list = page.getByRole("tablist", { name: "Long fixture tabs", exact: true });
    assert.equal(await list.getAttribute("aria-orientation"), "vertical");
    await current(page).focus();
    const before = await scrollState(page);
    await current(page).press("End");
    assert.equal(await current(page).textContent(), "Synthetic section 7");
    assert(await list.evaluate((el) => el.scrollTop > 0));
    assert.deepEqual(await scrollState(page), before);
    await current(page).press("ArrowUp");
    assert.equal(await current(page).textContent(), "Synthetic section 6");
    await current(page).press("Home");
    assert.equal(await current(page).textContent(), "Synthetic section 0");
    await page.getByRole("button", { name: "Disable selected", exact: true }).click();
    assert.equal(await page.getByRole("tab", { selected: true }).count(), 0);
    assert.equal(await page.getByLabel("Selected value", { exact: true }).textContent(), "item-0");
    const fallback = page.getByRole("tab", { name: "Synthetic section 2", exact: true });
    assert.equal(await fallback.getAttribute("tabindex"), "0");
    await fallback.press("Space");
    assert.equal(await current(page).textContent(), "Synthetic section 2");
    await page.getByRole("button", { name: "Remove selected", exact: true }).click();
    assert.equal(
      await page.getByRole("tab", { name: "Synthetic section 2", exact: true }).count(),
      0,
    );
    assert.equal(await page.getByLabel("Selected value", { exact: true }).textContent(), "item-2");
    const next = page.getByRole("tab", { name: "Synthetic section 3", exact: true });
    assert.equal(await next.getAttribute("tabindex"), "0");
    await next.press("Enter");
    assert.equal(await current(page).textContent(), "Synthetic section 3");
    await links(list);
    await page.getByRole("button", { name: "Disable all", exact: true }).click();
    assert.equal(
      await list
        .getByRole("tab")
        .evaluateAll((tabs) => tabs.filter((t) => t.tabIndex === 0).length),
      0,
    );
    assert.equal(await page.getByRole("tab", { selected: true }).count(), 0);
    assert.equal(await page.getByLabel("Submit calls", { exact: true }).textContent(), "0");
  },
);
