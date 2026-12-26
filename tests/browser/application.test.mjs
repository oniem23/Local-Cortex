import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";

async function openApplication(page, baseURL) {
  const api = await applicationApi(page);
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic response", { exact: true }).waitFor();
  return api;
}
async function openSettings(page) {
  await page.getByRole("button", { name: "Открыть настройки", exact: true }).first().click();
  return page.getByRole("dialog", { name: "Настройки", exact: true });
}
const writes = (api, path) =>
  api.calls.filter((call) => call.path === path && call.method !== "GET");

browserTest(
  "App settings export selection and pending native actions",
  async ({ page, baseURL }) => {
    const api = await openApplication(page, baseURL);
    const settings = await openSettings(page);
    await settings.getByRole("tab", { name: "Система", exact: true }).click();
    const exportButton = settings.locator("#exportModelsButton");
    assert.equal(await exportButton.getAttribute("type"), "button");
    await exportButton.click();
    const all = settings.getByRole("checkbox", { name: "Выбрать все готовые модели", exact: true });
    const a = settings.getByRole("checkbox", { name: "Synthetic A", exact: true });
    const b = settings.getByRole("checkbox", { name: "Synthetic B", exact: true });
    const unavailable = settings.getByRole("checkbox", { name: /Synthetic unavailable/ });
    await all.waitFor();
    assert(await all.isChecked());
    assert(await unavailable.isDisabled());
    await a.press("Space");
    assert(await all.evaluate((element) => element.indeterminate));
    await all.press("Space");
    assert(await a.isChecked());
    assert(await b.isChecked());
    await all.press("Space");
    assert(await settings.getByRole("button", { name: "Создать архив", exact: true }).isDisabled());
    await a.check();
    const held = api.holdNext("POST", "/model-transfer/exports");
    try {
      await settings.getByRole("button", { name: "Создать архив", exact: true }).click();
      await held.entered;
      assert(await exportButton.isDisabled());
      assert(await a.isDisabled());
      // The disabled ancestor fieldset must block programmatic native activation too.
      await exportButton.evaluate((element) => element.click());
      assert.deepEqual(
        writes(api, "/model-transfer/exports").map((call) => call.body),
        [{ models: ["synthetic-a"] }],
      );
    } finally {
      held.release();
    }
    await page.waitForFunction(
      () => !document.querySelector("#exportModelsButton")?.matches(":disabled"),
    );
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "App settings tabs and preference autosave preserve profile draft",
  async ({ page, baseURL }) => {
    const api = await openApplication(page, baseURL);
    const settings = await openSettings(page);
    const profileTab = settings.getByRole("tab", { name: "Профиль", exact: true });
    await profileTab.click();
    const prompt = settings.locator("#profileSystemPromptInput");
    await prompt.fill("Synthetic unsaved draft");
    await profileTab.focus();
    const vertical =
      (await profileTab.locator("..").getAttribute("aria-orientation")) === "vertical";
    await profileTab.press(vertical ? "ArrowDown" : "ArrowRight");
    const llm = settings.getByRole("tab", { name: "Чат / LLM", exact: true });
    assert.equal(await llm.getAttribute("aria-selected"), "true");
    assert(await llm.evaluate((element) => element === document.activeElement));
    const response = page.waitForResponse(
      (response) =>
        response.url().includes("/profiles/7001/preferences") &&
        response.request().method() === "PATCH",
    );
    await settings.locator("#streamingEnabledToggle").press("Space");
    await response;
    await page.waitForFunction(
      () => !document.querySelector("#streamingEnabledToggle")?.matches(":disabled"),
    );
    assert.deepEqual(
      writes(api, "/profiles/7001/preferences").map((call) => call.body),
      [{ settings: { streaming_enabled: false } }],
    );
    await profileTab.click();
    assert.equal(await prompt.inputValue(), "Synthetic unsaved draft");
    const save = settings.locator("#saveProfileSystemPromptButton");
    assert.equal(await save.getAttribute("type"), "button");
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/profiles/7001") && response.request().method() === "PATCH",
    );
    await save.click();
    await saved;
    assert.equal(writes(api, "/profiles/7001")[0].body.system_prompt, "Synthetic unsaved draft");
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "App composer click and Enter submit once; menu actions retain draft",
  async ({ page, baseURL }) => {
    const api = await openApplication(page, baseURL);
    const input = page.getByRole("textbox", { name: "Сообщение", exact: true });
    const send = page.getByRole("button", { name: "Отправить", exact: true });
    assert.equal(await send.getAttribute("type"), "submit");
    for (const [text, enter] of [
      ["Synthetic click submission", false],
      ["Synthetic Enter submission", true],
    ]) {
      await input.fill(text);
      const response = page.waitForResponse(
        (response) =>
          response.url().endsWith("/chat/tasks") && response.request().method() === "POST",
      );
      if (enter) await input.press("Enter");
      else await send.click();
      await response;
      await page.waitForFunction(
        () => !document.querySelector('textarea[aria-label="Сообщение"]')?.disabled,
      );
    }
    assert.deepEqual(
      writes(api, "/chat/tasks").map((call) => call.body.query),
      ["Synthetic click submission", "Synthetic Enter submission"],
    );
    await input.fill("Synthetic unsent draft");
    const menu = page.getByRole("button", { name: "Открыть меню действий", exact: true });
    await menu.click();
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("menu").waitFor({ state: "hidden" });
    assert(await menu.evaluate((element) => element === document.activeElement));
    await menu.click();
    await page.getByRole("menuitemcheckbox").click();
    await page.getByRole("menu").waitFor({ state: "hidden" });
    assert.equal(await input.inputValue(), "Synthetic unsent draft");
    assert.equal(writes(api, "/chat/tasks").length, 2);
    assert.deepEqual(api.unexpected, []);
  },
);
