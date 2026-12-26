import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const open = (page, baseURL) => page.goto(`${baseURL}/tests/browser/fixtures/shells.html`);

browserTest(
  "SidebarPanel tool slots collapse with inert content and reachable handles",
  async ({ page, baseURL, width }) => {
    await open(page, baseURL);
    const search = page.getByLabel("Search history");
    const action = button(page, "Refresh history");
    const entry = button(page, "History entry");
    assert((await search.boundingBox()).y < (await action.boundingBox()).y);
    assert((await action.boundingBox()).y < (await entry.boundingBox()).y);
    const toggle = button(page, "Свернуть Tool history");
    assert.equal(await toggle.getAttribute("aria-controls"), "fixture-tool");
    await search.fill("Synthetic query");
    await toggle.press("Enter");
    const collapsed = button(page, "Открыть Tool history");
    assert.equal(await collapsed.getAttribute("aria-expanded"), "false");
    assert(await search.isHidden());
    assert(await search.evaluate((el) => !!el.closest("[hidden][inert]")));
    await collapsed.focus();
    await collapsed.press("Tab");
    await page.keyboard.press("Shift+Tab");
    assert(await collapsed.evaluate((el) => el === document.activeElement));
    await collapsed.press("Space");
    assert(await search.isVisible());
    assert.equal(await search.inputValue(), "Synthetic query");
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    // Main navigation uses the consumer's mobile opener; its edge pill is desktop-only.
    if (width > 768) {
      const mainToggle = button(page, "Свернуть Main navigation");
      assert.equal(await mainToggle.getAttribute("aria-controls"), "fixture-main");
      await mainToggle.press("Enter");
      const mainOpen = button(page, "Открыть Main navigation");
      assert.equal(await mainOpen.getAttribute("aria-expanded"), "false");
      await mainOpen.press("Space");
      assert.equal(await mainToggle.getAttribute("aria-expanded"), "true");
    } else {
      assert(await page.locator('[aria-controls="fixture-main"]').isHidden());
    }
    const sentinel = await page.locator("[data-unscoped]").evaluate((el) => ({
      position: getComputedStyle(el).position,
      height: el.getBoundingClientRect().height,
    }));
    assert.equal(sentinel.position, "static");
    assert(sentinel.height < 100);
  },
);

browserTest(
  "WindowShell fullscreen matches viewport for modal and app",
  async ({ page, baseURL, width }) => {
    await open(page, baseURL);
    for (const kind of ["modal", "app"]) {
      await button(page, `Fullscreen ${kind}`).click();
      const dialog = page.getByRole("dialog", { name: `Fixture ${kind}`, exact: true });
      const rect = await dialog.boundingBox();
      for (const [actual, expected] of [
        [rect.x, 0],
        [rect.y, 0],
        [rect.width, width],
        [rect.height, 900],
      ])
        assert(Math.abs(actual - expected) < 1);
      assert.equal(await dialog.getAttribute("aria-modal"), String(kind === "modal"));
      assert.equal(
        await dialog.locator("[data-window-actions] button").count(),
        kind === "app" ? 2 : 1,
      );
      await dialog.getByRole("button", { name: "Закрыть", exact: true }).click();
      assert(await dialog.isHidden());
    }
  },
);

browserTest(
  "WindowShell backdrop policy and controlled minimize preserve mounted drafts",
  async ({ page, baseURL }) => {
    await open(page, baseURL);
    await button(page, "Open modal").click();
    const modal = page.getByRole("dialog", { name: "Fixture modal", exact: true });
    await page.getByLabel("Modal draft").fill("Synthetic retained modal");
    await modal.dispatchEvent("mousedown");
    assert.equal(await page.getByLabel("Close calls").textContent(), "0");
    await page.locator("#fixture-modal-backdrop").dispatchEvent("mousedown");
    assert(await modal.isHidden());
    assert.equal(await page.getByLabel("Close calls").textContent(), "1");
    await button(page, "Open app").click();
    const app = page.getByRole("dialog", { name: "Fixture app", exact: true });
    assert.equal(
      await page
        .locator("#fixture-app-backdrop")
        .evaluate((el) => getComputedStyle(el).pointerEvents),
      "none",
    );
    assert.equal(await app.evaluate((el) => getComputedStyle(el).pointerEvents), "auto");
    await page.locator("#fixture-app-backdrop").dispatchEvent("mousedown");
    assert(await app.isVisible());
    assert.equal(await page.getByLabel("Close calls").textContent(), "1");
    await page.getByLabel("App draft").fill("Synthetic retained app");
    await app.getByRole("button", { name: "Свернуть", exact: true }).click();
    assert(await app.isHidden());
    assert.equal(await page.getByLabel("Minimize calls").textContent(), "1");
    await button(page, "Open app").click();
    assert.equal(await page.getByLabel("App draft").inputValue(), "Synthetic retained app");
    await app.getByRole("button", { name: "Закрыть", exact: true }).click();
    assert.equal(await page.getByLabel("Close calls").textContent(), "2");
  },
);

browserTest(
  "App owns the main sidebar opener and inert collapsed content",
  async ({ page, baseURL }) => {
    await applicationApi(page);
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByText("Synthetic response", { exact: true }).waitFor();
    const opener = page.locator("#toggleSidebarButton");
    const sidebar = page.locator("#sidebar");
    assert.equal(await opener.getAttribute("aria-controls"), "sidebar");
    if ((await opener.getAttribute("aria-expanded")) === "true") await opener.press("Enter");
    assert.equal(await opener.getAttribute("aria-expanded"), "false");
    assert.equal(await sidebar.getAttribute("aria-hidden"), "true");
    assert(await sidebar.evaluate((el) => el.inert));
    await opener.press("Space");
    assert.equal(await opener.getAttribute("aria-expanded"), "true");
    assert.equal(await sidebar.getAttribute("aria-hidden"), "false");
    assert.equal(await sidebar.evaluate((el) => el.inert), false);
    assert(await sidebar.isVisible());
  },
);
