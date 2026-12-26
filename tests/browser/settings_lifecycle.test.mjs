import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";
const profiles = () =>
  [7001, 7003].map((id) => ({
    id,
    name: `Synthetic ${id}`,
    system_prompt: `Saved ${id}`,
    preferences: { settings: { streaming_enabled: true }, chat: {}, asr: {}, tts: {} },
  }));
async function open(page, baseURL, options = {}) {
  const api = await applicationApi(page, { profiles: profiles(), ...options });
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic response", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
  await dialog.locator("#profileSystemPromptInput").waitFor();
  return { api, dialog };
}
async function idle(dialog) {
  await dialog.page().waitForFunction(() => {
    const fieldset = document.querySelector('[role="dialog"] fieldset');
    return fieldset && !fieldset.disabled;
  });
}
async function choose(dialog, id, label) {
  await dialog.locator(`#${id}`).locator("..").getByRole("combobox").click();
  await dialog.page().getByRole("option", { name: label, exact: true }).click();
}
browserTest(
  "Scoped profile save, autosave draft preservation, errors and reopen",
  async ({ page, baseURL }) => {
    const { api, dialog } = await open(page, baseURL);
    const prompt = dialog.locator("#profileSystemPromptInput");
    await prompt.fill("Synthetic unsaved draft");
    await dialog.getByRole("tab", { name: "Чат / LLM", exact: true }).click();
    await dialog.locator("#streamingEnabledToggle").click();
    await idle(dialog);
    await dialog.getByRole("tab", { name: "Профиль", exact: true }).click();
    assert.equal(await prompt.inputValue(), "Synthetic unsaved draft");
    await choose(dialog, "profileManagementSelect", "Synthetic 7003");
    assert.equal(await prompt.inputValue(), "Saved 7003");
    await prompt.fill("Synthetic saved beta draft");
    api.failNext("PATCH", "/profiles/7003", "Synthetic save failure");
    await dialog.locator("#saveProfileSystemPromptButton").click();
    await dialog.getByText("Synthetic save failure", { exact: true }).waitFor();
    assert.equal(await prompt.inputValue(), "Synthetic saved beta draft");
    await dialog.locator("#saveProfileSystemPromptButton").click();
    await idle(dialog);
    assert.deepEqual(
      api.calls.filter((c) => c.method === "PATCH" && c.path === "/profiles/7003").at(-1).body
        .system_prompt,
      "Synthetic saved beta draft",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    await choose(dialog, "profileManagementSelect", "Synthetic 7003");
    assert.equal(await prompt.inputValue(), "Synthetic saved beta draft");
    assert.deepEqual(api.unexpected, []);
  },
);
browserTest(
  "Late profile inventory and export preview cannot replace reopened view",
  async ({ page, baseURL }) => {
    const { api, dialog } = await open(page, baseURL);
    await page.keyboard.press("Escape");
    const held = api.holdNext("GET", "/profiles");
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    await held.entered;
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    await idle(dialog);
    await dialog.locator("#profileSystemPromptInput").fill("Synthetic current view draft");
    held.release();
    await page.waitForResponse((r) => new URL(r.url()).pathname === "/profiles");
    assert.equal(
      await dialog.locator("#profileSystemPromptInput").inputValue(),
      "Synthetic current view draft",
    );
    await dialog.getByRole("tab", { name: "Система", exact: true }).click();
    const preview = api.holdNext("GET", "/model-transfer/export-preview");
    await dialog.locator("#exportModelsButton").click();
    await preview.entered;
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    preview.release();
    await page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/model-transfer/export-preview",
    );
    await idle(dialog);
    assert.equal(
      await dialog.getByRole("button", { name: "Создать архив", exact: true }).count(),
      0,
    );
    api.failNext("GET", "/model-transfer/export-preview", "Synthetic preview failure");
    await dialog.locator("#exportModelsButton").click();
    await dialog.getByText("Synthetic preview failure", { exact: true }).waitFor();
    await dialog.locator("#exportModelsButton").click();
    await dialog.getByRole("button", { name: "Создать архив", exact: true }).click();
    await idle(dialog);
    assert.deepEqual(api.calls.find((c) => c.path === "/model-transfer/exports").body, {
      models: ["synthetic-a", "synthetic-b"],
    });
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "Model switch clears scoped edits and reset restores defaults for selected profile",
  async ({ page, baseURL }) => {
    const { api, dialog } = await open(page, baseURL, {
      models: [{ name: "synthetic-model" }, { name: "synthetic-second" }],
    });
    await choose(dialog, "profileManagementSelect", "Synthetic 7003");
    await dialog.getByRole("tab", { name: "Чат / LLM", exact: true }).click();
    const temperature = dialog.locator("#temperatureInput");
    await temperature.fill("1.2");
    await choose(dialog, "llmModelSelect", "synthetic-second");
    await page.waitForFunction(() => document.querySelector("#temperatureInput")?.value === "0.5");
    await temperature.fill("1.4");
    await dialog.locator("#resetModelSettingsButton").click();
    await idle(dialog);
    assert.equal(await temperature.inputValue(), "0.5");
    assert.deepEqual(api.calls.find((c) => c.path === "/model_settings/reset_to_defaults").body, {
      profile_id: 7003,
      model_name: "synthetic-second",
    });
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "Late model settings from previous profile do not replace active profile draft",
  async ({ page, baseURL }) => {
    const { api, dialog } = await open(page, baseURL);
    const held = api.holdNext("GET", "/model_settings");
    await choose(dialog, "profileManagementSelect", "Synthetic 7003");
    await held.entered;
    await choose(dialog, "profileManagementSelect", "Synthetic 7001");
    await dialog.getByRole("tab", { name: "Чат / LLM", exact: true }).click();
    const temperature = dialog.locator("#temperatureInput");
    await page.waitForFunction(() => document.querySelector("#temperatureInput")?.value === "0.5");
    await temperature.fill("1.7");
    held.release();
    // Aborted old HTTP responses need not emit response events in Chromium.
    await dialog.getByRole("tab", { name: "Профиль", exact: true }).click();
    await dialog.getByRole("tab", { name: "Чат / LLM", exact: true }).click();
    assert.equal(await temperature.inputValue(), "1.7");
    assert.deepEqual(api.unexpected, []);
  },
);
