import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { chatLifecycleApi } from "./fixtures/chatLifecycleApi.mjs";

async function open(page, baseURL, options) {
  const api = await chatLifecycleApi(page, options);
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic initial history", { exact: true }).waitFor();
  await page.waitForFunction(
    () => !document.querySelector('textarea[aria-label="Сообщение"]')?.disabled,
  );
  return api;
}
async function send(page) {
  await page
    .getByRole("textbox", { name: "Сообщение", exact: true })
    .fill("Synthetic lifecycle prompt");
  await page.getByRole("button", { name: "Отправить", exact: true }).click();
  await page.getByRole("button", { name: "Стоп", exact: true }).waitFor();
}
async function idle(page, text) {
  await page.getByText(text, { exact: true }).waitFor();
  await page.getByRole("button", { name: "Отправить", exact: true }).waitFor();
  assert.equal(
    await page.getByRole("textbox", { name: "Сообщение", exact: true }).isEnabled(),
    true,
  );
}
function scoped(api) {
  for (const call of api.calls.filter((c) => c.path.startsWith("/chat/tasks/"))) {
    assert.equal(call.query.profile_id, "7001");
    assert.equal(call.query.session_id, "synthetic-session");
  }
  assert.deepEqual(api.unexpected, []);
}

browserTest(
  "App SSE response settles into persisted terminal history",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL);
    await send(page);
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    assert.equal(
      await page.getByRole("textbox", { name: "Сообщение", exact: true }).isDisabled(),
      true,
    );
    api.complete();
    await idle(page, "Synthetic completed history");
    assert.equal(await page.getByText("Synthetic streamed response", { exact: true }).count(), 0);
    assert.equal(
      api.calls.filter((c) => c.path === "/chat/tasks" && c.method === "POST").length,
      1,
    );
    scoped(api);
  },
);

browserTest(
  "App Stop confirms cancellation and reloads server history",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL);
    await send(page);
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Стоп", exact: true }).click();
    await idle(page, "Synthetic cancelled history");
    assert.equal(api.calls.filter((c) => c.path.endsWith("/cancel")).length, 1);
    scoped(api);
  },
);

browserTest(
  "App failed SSE transport recovers terminal snapshot by polling",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL, { brokenEvents: true });
    const failedEvents = page.waitForEvent("requestfailed", (request) =>
      request.url().includes("/chat/tasks/synthetic-task/events?"),
    );
    const snapshot = page.waitForResponse(
      (r) => r.url().includes("/chat/tasks/synthetic-task?") && r.request().method() === "GET",
    );
    await send(page);
    await Promise.all([failedEvents, snapshot]);
    assert(api.events > 0);
    api.complete("Synthetic poll recovered history");
    await idle(page, "Synthetic poll recovered history");
    scoped(api);
  },
);

browserTest(
  "App failed cancellation remains stoppable and retry succeeds",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL);
    await send(page);
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    api.failNextCancel();
    await page.getByRole("button", { name: "Стоп", exact: true }).click();
    await page.getByText("Synthetic cancel unavailable", { exact: true }).waitFor();
    assert(await page.getByRole("textbox", { name: "Сообщение", exact: true }).isDisabled());
    await page.getByRole("button", { name: "Стоп", exact: true }).click();
    await idle(page, "Synthetic cancelled history");
    assert.equal(api.calls.filter((c) => c.path.endsWith("/cancel")).length, 2);
    scoped(api);
  },
);

async function profile(page, name) {
  const toggle = page.locator("#toggleSidebarButton");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.press("Enter");
  await page.getByRole("combobox", { name: "Профиль", exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
  if ((await toggle.getAttribute("aria-expanded")) === "true") await toggle.press("Enter");
}

browserTest(
  "App profile detaches running task without cancellation and recovers on return",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL);
    await send(page);
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    const latePoll = api.holdNextPoll();
    await latePoll.entered;
    await profile(page, "Synthetic Beta");
    await idle(page, "Synthetic Beta history");
    latePoll.release();
    await latePoll.completed;
    assert.equal(await page.getByText("Synthetic Beta history", { exact: true }).count(), 1);
    assert.equal(await page.getByText("Synthetic streamed response", { exact: true }).count(), 0);
    assert.equal(api.calls.filter((c) => c.path.endsWith("/cancel")).length, 0);
    const before = api.calls.filter((c) => c.path === "/chat/tasks/synthetic-task").length;
    await profile(page, "Synthetic Alpha");
    await page.getByRole("button", { name: "Стоп", exact: true }).waitFor();
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    assert(api.calls.filter((c) => c.path === "/chat/tasks/synthetic-task").length > before);
    api.complete("Synthetic resumed history");
    await idle(page, "Synthetic resumed history");
    assert.equal(api.calls.filter((c) => c.path.endsWith("/cancel")).length, 0);
    assert.equal(
      api.calls.filter((c) => c.path === "/chat/tasks" && c.method === "POST").length,
      1,
    );
    scoped(api);
  },
);

browserTest(
  "App manual model choice persists only to its selected session",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL);
    const model = page.getByRole("combobox", { name: "Модель чата", exact: true });
    await model.click();
    const saved = page.waitForResponse(
      (r) => r.url().includes("/sessions/synthetic-session?") && r.request().method() === "PATCH",
    );
    await page.getByRole("option", { name: "Synthetic second model", exact: true }).click();
    await saved;
    const patches = api.calls.filter((c) => c.method === "PATCH");
    assert.deepEqual(
      patches.map((c) => ({ path: c.path, body: c.body, query: c.query })),
      [
        {
          path: "/sessions/synthetic-session",
          body: { model_name: "synthetic-second" },
          query: { profile_id: "7001" },
        },
      ],
    );
    await profile(page, "Synthetic Beta");
    await idle(page, "Synthetic Beta history");
    assert.equal(await model.getAttribute("title"), "Synthetic model");
    await profile(page, "Synthetic Alpha");
    await idle(page, "Synthetic initial history");
    assert.equal(await model.getAttribute("title"), "Synthetic second model");
    scoped(api);
  },
);

browserTest(
  "App Stop after profile recovery reloads cancelled task history",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL);
    await send(page);
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    await profile(page, "Synthetic Beta");
    await idle(page, "Synthetic Beta history");
    await profile(page, "Synthetic Alpha");
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Стоп", exact: true }).click();
    await idle(page, "Synthetic cancelled history");
    assert.equal(api.calls.filter((c) => c.path.endsWith("/cancel")).length, 1);
    scoped(api);
  },
);

browserTest(
  "App accepted task survives transient initial history failure",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL, { failAcceptedHistory: true });
    const failedHistory = page.waitForResponse(
      (r) => r.url().includes("/sessions/synthetic-session/messages?") && r.status() === 503,
    );
    await send(page);
    await failedHistory;
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    assert(await page.getByRole("textbox", { name: "Сообщение", exact: true }).isDisabled());
    api.complete("Synthetic recovered after history failure");
    await idle(page, "Synthetic recovered after history failure");
    assert.equal(
      api.calls.filter((c) => c.path === "/chat/tasks" && c.method === "POST").length,
      1,
    );
    assert.equal(api.calls.filter((c) => c.path.endsWith("/cancel")).length, 0);
    scoped(api);
  },
);

browserTest(
  "App native EventSource reconnect discards replayed delta sequence",
  async ({ page, baseURL }) => {
    const api = await open(page, baseURL, { replayEvents: true });
    await send(page);
    await page.getByText("Synthetic streamed response", { exact: true }).waitFor();
    assert(api.events >= 2);
    assert.equal(
      await page
        .getByText("Synthetic streamed Synthetic streamed response", { exact: true })
        .count(),
      0,
    );
    api.complete("Synthetic reconnect completed history");
    await idle(page, "Synthetic reconnect completed history");
    scoped(api);
  },
);
