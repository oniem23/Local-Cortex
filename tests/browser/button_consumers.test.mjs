import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";
const label = (page, name) => page.getByLabel(name, { exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });

browserTest(
  "WindowShell and FilePicker actions do not submit their parent form",
  async ({ page, baseURL, width }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/buttonConsumers.html`);
    const picker = button(page, "Pick synthetic files");
    assert.equal(await picker.getAttribute("type"), "button");
    assert((await picker.boundingBox()).height >= 44);
    const chooserPromise = page.waitForEvent("filechooser");
    await picker.press("Space");
    const chooser = await chooserPromise;
    await chooser.setFiles([
      { name: "synthetic.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic fixture") },
      { name: "second.txt", mimeType: "text/plain", buffer: Buffer.from("Second fixture") },
    ]);
    assert.equal(await label(page, "Selection count").textContent(), "1");
    assert.equal(await label(page, "Submit count").textContent(), "0");
    await page.getByText("Выбрано файлов: 2", { exact: true }).waitFor();
    await button(page, "Open fixture window").click();
    const window = page.getByRole("dialog", { name: "Synthetic consumer window", exact: true });
    const minimize = window.getByRole("button", { name: "Свернуть", exact: true });
    assert.equal(await minimize.getAttribute("type"), "button");
    assert((await minimize.boundingBox()).height >= (width < 769 ? 44 : 32));
    await minimize.focus();
    await minimize.press("Enter");
    assert.equal(await label(page, "Minimize count").textContent(), "1");
    assert.equal(await label(page, "Close count").textContent(), "0");
    await button(page, "Open fixture window").click();
    const close = window.getByRole("button", { name: "Закрыть", exact: true });
    await close.press("Space");
    assert.equal(await label(page, "Close count").textContent(), "1");
    assert.equal(await label(page, "Submit count").textContent(), "0");
    for (const [name, min] of [
      ["Regular size", 44],
      ["Compact size", width < 769 ? 44 : 32],
      ["Icon size", width < 769 ? 44 : 36],
    ]) {
      const rect = await button(page, name).boundingBox();
      assert(rect.height >= min, `${name} height`);
      if (name === "Icon size") assert.equal(rect.height, rect.width);
    }
    await button(page, "Focus save ref").click();
    const save = button(page, "Save fixture");
    assert(await save.evaluate((el) => el === document.activeElement));
    await save.press("Tab");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await save.evaluate((el) => getComputedStyle(el).outlineStyle), "solid");
  },
);

browserTest(
  "Consumer pending state blocks repeated native submit and file selection",
  async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/buttonConsumers.html`);
    const save = button(page, "Save fixture");
    await save.press("Enter");
    assert.equal(await label(page, "Submit count").textContent(), "1");
    assert(await save.isDisabled());
    assert.equal(await save.getAttribute("aria-busy"), "true");
    assert(await button(page, "Pick synthetic files").isDisabled());
    assert(await page.locator('input[type="file"]').isDisabled());
    await save.evaluate((el) => el.click());
    assert.equal(await label(page, "Submit count").textContent(), "1");
    await button(page, "Complete fixture operation").click();
    assert(await save.isEnabled());
    assert.equal(await save.getAttribute("aria-busy"), "false");
    await save.click();
    assert.equal(await label(page, "Submit count").textContent(), "2");
  },
);

browserTest(
  "Analytics refresh and reset are explicit single native actions",
  async ({ page, baseURL }) => {
    const api = await applicationApi(page);
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByText("Synthetic response", { exact: true }).waitFor();
    await button(page, "Открыть настройки").click();
    const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
    await settings.getByRole("tab", { name: "Аналитика", exact: true }).click();
    await settings.getByText("Аналитика обновлена.", { exact: true }).waitFor();
    const reads = () =>
      api.calls.filter((c) => c.method === "GET" && c.path === "/analytics/usage").length;
    const refresh = settings.getByRole("button", { name: "Обновить", exact: true });
    assert.equal(await refresh.getAttribute("type"), "button");
    for (const activate of [
      () => refresh.click(),
      () => refresh.press("Enter"),
      () => refresh.press("Space"),
    ]) {
      const before = reads();
      const response = page.waitForResponse(
        (r) => new URL(r.url()).pathname === "/analytics/usage",
      );
      await activate();
      await response;
      await settings.getByText("Аналитика обновлена.", { exact: true }).waitFor();
      assert.equal(reads(), before + 1);
    }
    const reset = settings.getByRole("button", { name: "Сбросить фильтры", exact: true });
    assert.equal(await reset.getAttribute("type"), "button");
    assert(await reset.isDisabled());
    const date = settings.locator('input[type="date"]').first();
    const filtered = page.waitForResponse(
      (r) => new URL(r.url()).searchParams.get("date_from") === "2026-01-01",
    );
    await date.fill("2026-01-01");
    await filtered;
    assert(await reset.isEnabled());
    const before = reads();
    const cleared = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/analytics/usage" &&
        !new URL(r.url()).searchParams.has("date_from"),
    );
    await reset.click();
    await cleared;
    assert.equal(await date.inputValue(), "");
    assert(await reset.isDisabled());
    assert.equal(reads(), before + 1);
    assert.deepEqual(api.unexpected, []);
  },
);
