import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";
async function clickLabel(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const rect = await locator.boundingBox();
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
}
const shape = (control) =>
  control.evaluate((el) => {
    const s = getComputedStyle(el),
      b = getComputedStyle(el, "::before");
    return {
      appearance: s.appearance,
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      outline: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      pseudo: b.content,
    };
  });
async function openSettings(page, baseURL, options) {
  const api = await applicationApi(page, options);
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic response", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
  return { api, settings: page.getByRole("dialog", { name: "Настройки", exact: true }) };
}

browserTest(
  "Checkbox shape, label, partial selection and checked Switch focus remain distinct",
  async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/controls.html`);
    const all = page.getByRole("checkbox", { name: "Select all", exact: true });
    assert(await all.evaluate((el) => el.indeterminate));
    const box = await shape(all);
    assert(["auto", "checkbox"].includes(box.appearance));
    assert.equal(box.width, 18);
    assert.equal(box.height, 18);
    assert.equal(box.pseudo, "none");
    await page.getByText("Select all", { exact: true }).click();
    assert(await page.getByRole("checkbox", { name: "Item a", exact: true }).isChecked());
    assert(await page.getByRole("checkbox", { name: "Item b", exact: true }).isChecked());
    assert.equal(await all.evaluate((el) => el.indeterminate), false);
    const a = page.getByRole("checkbox", { name: "Item a", exact: true });
    await a.press("Space");
    assert(await all.evaluate((el) => el.indeterminate));
    assert.equal((await shape(a)).outline, "solid");
    assert.equal((await shape(a)).outlineWidth, "2px");
    const dependent = page.getByRole("checkbox", { name: "Dependent checkbox", exact: true });
    assert(await dependent.isDisabled());
    await dependent.evaluate((el) => el.click());
    assert(await dependent.isChecked());
    const toggle = page.getByRole("switch", { name: "Enable preference", exact: true });
    const off = await shape(toggle);
    assert.equal(off.appearance, "none");
    assert(off.width > off.height);
    await toggle.press("Space");
    assert(await toggle.isChecked());
    assert(await dependent.isEnabled());
    assert.equal((await shape(toggle)).outline, "solid");
    assert.equal((await shape(toggle)).outlineWidth, "2px");
    assert.equal((await shape(all)).width, 18);
  },
);

browserTest(
  "Export native selection handles disabled labels, partial and empty previews",
  async ({ page, baseURL }) => {
    const { api, settings } = await openSettings(page, baseURL, { exportModels: [] });
    await settings.getByRole("tab", { name: "Система", exact: true }).click();
    await settings.locator("#exportModelsButton").click();
    const all = settings.getByRole("checkbox", { name: "Выбрать все готовые модели", exact: true });
    await all.waitFor();
    assert(await all.isDisabled());
    assert.equal(await all.isChecked(), false);
    assert.equal(await all.evaluate((el) => el.indeterminate), false);
    const box = await shape(all);
    assert(["auto", "checkbox"].includes(box.appearance));
    assert.equal(box.width, box.height);
    assert(await settings.getByRole("button", { name: "Создать архив", exact: true }).isDisabled());
    await clickLabel(page, all.locator(".."));
    assert.equal(await all.isChecked(), false);
    assert.equal(api.calls.filter((c) => c.path === "/model-transfer/exports").length, 0);
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "Settings Switch label and Space save once and stay disabled during pending PATCH",
  async ({ page, baseURL }) => {
    const { api, settings } = await openSettings(page, baseURL);
    await settings.getByRole("tab", { name: "Чат / LLM", exact: true }).click();
    const toggle = settings.locator("#streamingEnabledToggle");
    assert(await toggle.isChecked());
    const writes = () =>
      api.calls.filter((c) => c.path === "/profiles/7001/preferences" && c.method === "PATCH");
    const held = api.holdNext("PATCH", "/profiles/7001/preferences");
    try {
      await toggle.locator("..").getByText("Стриминг ответов", { exact: true }).click();
      await held.entered;
      assert(await toggle.isDisabled());
      assert.equal(await toggle.isChecked(), false);
      await toggle.evaluate((el) => el.click());
      await clickLabel(page, toggle.locator("..").getByText("Стриминг ответов", { exact: true }));
      assert.equal(writes().length, 1);
      assert.deepEqual(writes()[0].body, { settings: { streaming_enabled: false } });
    } finally {
      held.release();
    }
    await page.waitForFunction(
      () => !document.querySelector("#streamingEnabledToggle").matches(":disabled"),
    );
    const response = page.waitForResponse(
      (r) =>
        r.request().method() === "PATCH" &&
        new URL(r.url()).pathname === "/profiles/7001/preferences",
    );
    await toggle.press("Space");
    await response;
    await page.waitForFunction(
      () => !document.querySelector("#streamingEnabledToggle").matches(":disabled"),
    );
    assert(await toggle.isChecked());
    assert.equal(writes().length, 2);
    assert.deepEqual(writes()[1].body, { settings: { streaming_enabled: true } });
    // Native disabled controls lose focus while saving. Verify the ring after
    // keyboard focus is acquired again, not an undocumented auto-restore policy.
    await toggle.focus();
    assert(await toggle.evaluate((el) => el === document.activeElement));
    assert.equal((await shape(toggle)).outline, "solid");
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "Legacy preference CSS is scoped and leaves model export selection native",
  async ({ page, baseURL }) => {
    await page.goto(`${baseURL}/tests/browser/fixtures/legacySelection.html`);
    const frame = page.frameLocator('iframe[title="Legacy selection"]');
    const toggle = frame.locator("#streamingEnabledToggle");
    await page.waitForFunction(() => {
      const el = document
        .querySelector("iframe")
        .contentDocument?.querySelector("#streamingEnabledToggle");
      return el && getComputedStyle(el).appearance === "none";
    });
    const style = await shape(toggle);
    assert.equal(style.width, 42);
    assert.equal(style.height, 22);
    await toggle.press("Space");
    assert(await toggle.isChecked());
    assert.equal((await shape(toggle)).outline, "solid");
    await frame.locator("#modelExportBackdrop").evaluate((el) => (el.hidden = false));
    const all = frame.locator("#selectAllModelExportInput");
    const box = await shape(all);
    assert(["auto", "checkbox"].includes(box.appearance));
    assert.equal(box.width, box.height);
    assert.equal(box.pseudo, "none");
    assert.notEqual(await all.getAttribute("role"), "switch");
    await frame.locator("body").evaluate((el) => el.removeAttribute("data-legacy-ui"));
    assert(["auto", "checkbox"].includes((await shape(toggle)).appearance));
  },
);
