import assert from "node:assert/strict";
import { browserTest } from "./harness.mjs";
import { applicationApi } from "./fixtures/applicationApi.mjs";
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function start(page, baseURL) {
  const api = await applicationApi(page);
  await page.goto(`${baseURL}/tests/browser/fixtures/application.html`);
  await page.getByText("Synthetic response", { exact: true }).waitFor();
  return api;
}
async function drop(page, files) {
  const transfer = await page.evaluateHandle((files) => {
    const data = new DataTransfer();
    for (const f of files)
      data.items.add(new File([new Uint8Array(f.bytes || [0, 1, 2])], f.name, { type: f.type }));
    return data;
  }, files);
  const target = page.locator("main");
  await target.dispatchEvent("dragover", { dataTransfer: transfer });
  await target.dispatchEvent("drop", { dataTransfer: transfer });
  await transfer.dispose();
}
async function dock(page) {
  const nav = page.getByRole("navigation", { name: "Инструменты", exact: true });
  if (!(await nav.isVisible())) await button(page, "Открыть список диалогов").click();
  return nav;
}
browserTest(
  "App media drop requires confirmation; ASR retains draft and only studio apps enter dock",
  async ({ page, baseURL, width }) => {
    const api = await start(page, baseURL);
    await page.route("**/tts/history*", (route) => route.fulfill({ json: { items: [] } }));
    await page.route("**/tts/health", (route) => route.fulfill({ json: { status: "ok" } }));
    await page.route("**/transcribe/tasks", (route) =>
      route.fulfill({
        json: {
          id: "synthetic-drop-task",
          state: "completed",
          result: { text: "Synthetic dropped transcript" },
        },
      }),
    );
    await drop(page, [{ name: "synthetic.wav", type: "audio/wav" }]);
    const confirm = page.getByRole("dialog", { name: "Продолжить действие?", exact: true });
    await confirm.waitFor();
    await confirm.getByRole("button", { name: "Отмена", exact: true }).click();
    assert.equal(await page.getByRole("dialog", { name: "ASR Studio", exact: true }).count(), 0);
    await drop(page, [{ name: "synthetic.wav", type: "audio/wav" }]);
    await confirm.getByRole("button", { name: "Продолжить", exact: true }).click();
    const studio = page.getByRole("dialog", { name: "ASR Studio", exact: true });
    await studio.waitFor();
    const editor = studio.getByRole("textbox", { name: "Транскрипт", exact: true });
    await editor.fill("Synthetic retained ASR draft");
    await studio.getByRole("button", { name: "Свернуть", exact: true }).click();
    const nav = await dock(page);
    await nav.getByRole("button", { name: /ASR Studio/ }).click();
    assert.equal(await editor.inputValue(), "Synthetic retained ASR draft");
    await studio.getByRole("button", { name: "Закрыть", exact: true }).click();
    assert.equal(await nav.getByRole("button", { name: /ASR Studio/ }).count(), 0);
    if (
      width === 390 &&
      (await page.locator("#toggleSidebarButton").getAttribute("aria-expanded")) === "true"
    )
      await page.locator("#toggleSidebarButton").press("Enter");
    await button(page, "Открыть меню действий").click();
    await page.getByRole("menuitem", { name: "Озвучить", exact: true }).click();
    const tts = page.getByRole("dialog", { name: "TTS Studio", exact: true });
    await tts.waitFor();
    await tts.getByRole("button", { name: "Свернуть", exact: true }).click();
    await button(page, "Открыть RAG").click();
    const rag = page.getByRole("dialog", { name: "Знания / RAG", exact: true });
    await rag.waitFor();
    await rag.getByRole("button", { name: "Закрыть", exact: true }).click();
    const tools = await dock(page);
    assert.equal(await tools.getByRole("button").count(), 1);
    assert(await tools.getByRole("button", { name: /TTS Studio/ }).isVisible());
    await tools.getByRole("button", { name: /TTS Studio/ }).click();
    await tts.getByRole("button", { name: "Закрыть", exact: true }).click();
    assert.equal(await tools.getByRole("button", { name: /TTS Studio/ }).count(), 0);
    assert.deepEqual(api.unexpected, []);
  },
);
browserTest(
  "App image drop uploads in current scope, removes cleanly and rejects mixed drops",
  async ({ page, baseURL }) => {
    const api = await start(page, baseURL);
    const uploads = [],
      deletes = [];
    await page.route("**/chat/attachments", (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      uploads.push(route.request().postData());
      return route.fulfill({
        json: {
          id: "synthetic-image",
          media_url: "/chat/attachments/synthetic-image",
          size_bytes: 3,
          mime_type: "image/png",
        },
      });
    });
    await page.route("**/chat/attachments/synthetic-image", (route) => {
      deletes.push(route.request().method());
      return route.fulfill({ json: { ok: true } });
    });
    const bytes = Array.from(
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9wAAAABJRU5ErkJggg==",
        "base64",
      ),
    );
    await drop(page, [{ name: "synthetic.png", type: "image/png", bytes }]);
    const attachments = page.getByRole("list", { name: "Изображения к сообщению", exact: true });
    await attachments.getByText("Готово", { exact: true }).waitFor();
    assert.equal(uploads.length, 1);
    assert.match(uploads[0], /7001/);
    assert.match(uploads[0], /synthetic-session/);
    await button(page, "Удалить изображение synthetic.png").click();
    await attachments.waitFor({ state: "detached" });
    assert.deepEqual(deletes, ["DELETE"]);
    await drop(page, [
      { name: "synthetic.wav", type: "audio/wav" },
      { name: "synthetic.png", type: "image/png", bytes },
    ]);
    await page
      .getByText("Перетащите несколько изображений либо один аудио/видеофайл.", { exact: true })
      .waitFor();
    assert.equal(uploads.length, 1);
    assert.equal(
      await page.getByRole("dialog", { name: "Продолжить действие?", exact: true }).count(),
      0,
    );
    assert.deepEqual(api.unexpected, []);
  },
);
