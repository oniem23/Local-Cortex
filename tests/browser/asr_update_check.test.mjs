import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";

browserTest(
  "ASR update checks preserve GET semantics and prepare only when required",
  async ({ page, baseURL }) => {
    const api = await applicationApi(page);
    let response = {
      status: "up_to_date",
      local_revision: "synthetic-local",
      remote_revision: "synthetic-remote",
    };
    let fail = false;
    const calls = [];
    await page.route("**/whisper/models**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      calls.push({ path, method: request.method(), body: request.postDataJSON() });
      if (path === "/whisper/models")
        return route.fulfill({
          json: {
            items: [
              { name: "synthetic-asr", title: "Synthetic ASR", installed: true, ready: true },
              {
                name: "synthetic-catalog",
                title: "Synthetic catalog",
                installed: false,
                ready: false,
              },
            ],
            downloads: [],
          },
        });
      if (path === "/whisper/models/prepare")
        return route.fulfill({ json: { task_id: "synthetic-prepare", state: "pending" } });
      assert.equal(path, "/whisper/models/update-check/synthetic-asr");
      return route.fulfill(
        fail ? { status: 500, json: { detail: "Synthetic check failure" } } : { json: response },
      );
    });
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByText("Synthetic response", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
    await dialog.getByRole("tab", { name: "ASR", exact: true }).click();
    await dialog.locator("#asrLibraryToggle").click();
    const check = dialog.getByRole("button", { name: "Проверить обновления", exact: true });
    assert.equal(await check.count(), 1);
    await check.click();
    await dialog.getByRole("status").filter({ hasText: "up_to_date" }).waitFor();
    assert.match(await dialog.getByRole("status").innerText(), /synthetic-local.*synthetic-remote/);
    response = { status: "update_available", update_available: true };
    await check.click();
    await dialog.getByRole("status").filter({ hasText: "Доступно обновление" }).waitFor();
    assert.equal(calls.filter((c) => c.method === "POST").length, 0);
    fail = true;
    await check.click();
    await dialog.getByRole("status").filter({ hasText: "Synthetic check failure" }).waitFor();
    fail = false;
    response = { status: "runtime_missing", prepare_required: true };
    const before = calls.filter((c) => c.path === "/whisper/models").length;
    await check.click();
    await dialog.getByRole("status").filter({ hasText: "Задача загрузки принята" }).waitFor();
    assert.deepEqual(
      calls.filter((c) => c.method === "POST").map((c) => c.body),
      [{ model: "synthetic-asr", force: false }],
    );
    assert.ok(calls.filter((c) => c.path === "/whisper/models").length > before);
    assert.ok(
      calls.filter((c) => c.path.includes("update-check")).every((c) => c.method === "GET"),
    );
    assert.deepEqual(api.unexpected, []);
  },
);

browserTest(
  "Late ASR check cannot prepare a model after leaving its view",
  async ({ page, baseURL }) => {
    await applicationApi(page);
    let release, enter;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    const entered = new Promise((resolve) => {
      enter = resolve;
    });
    let posts = 0;
    await page.route("**/whisper/models**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/whisper/models")
        return route.fulfill({
          json: {
            items: [{ name: "synthetic-asr", installed: true, ready: false }],
            downloads: [],
          },
        });
      if (route.request().method() === "POST") {
        posts++;
        return route.fulfill({ json: { task_id: "synthetic-task" } });
      }
      enter();
      await held;
      return route.fulfill({ json: { status: "runtime_missing", prepare_required: true } });
    });
    await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
    await page.getByText("Synthetic response", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Открыть настройки", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
    await dialog.getByRole("tab", { name: "ASR", exact: true }).click();
    await dialog.locator("#asrLibraryToggle").click();
    const check = dialog.getByRole("button", { name: "Проверить обновления", exact: true });
    await check.click();
    await entered;
    assert.equal(await check.isDisabled(), true);
    await dialog.getByRole("tab", { name: "Профиль", exact: true }).click();
    const received = page.waitForResponse((r) => r.url().includes("update-check"));
    release();
    await received;
    await page.waitForFunction(() => !document.querySelector('[role="dialog"] fieldset').disabled);
    assert.equal(posts, 0);
    assert.doesNotMatch(
      await dialog.getByRole("status").innerText(),
      /runtime_missing|Задача загрузки принята/,
    );
  },
);
