import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";

const source = await readFile(
  new URL("../../react/src/features/settings/useSettingsTransfer.ts", import.meta.url),
  "utf8",
);
const compiled = (await transformWithOxc(source.replace(/^import .*?;\n/gms, ""), "transfer.ts"))
  .code;
const factory = await import(
  `data:text/javascript;base64,${Buffer.from(`export function setup(adapters) { const {useRef,useState,request,useModelExportTask,formatBytes,runtimeRequirements,window} = adapters; ${compiled.replaceAll("export ", "")} return useSettingsTransfer; }`).toString("base64")}`
);
function harness(request, confirm = () => true) {
  const cells = [];
  let cursor = 0;
  const texts = [];
  let refreshed = 0;
  const view = { current: { open: true, revision: 1 } };
  let taskId = null;
  const hook = factory.setup({
    useRef(value) {
      const i = cursor++;
      return (cells[i] ||= { current: value });
    },
    useState(value) {
      const i = cursor++;
      if (!(i in cells)) cells[i] = value;
      return [
        cells[i],
        (next) => {
          cells[i] = typeof next === "function" ? next(cells[i]) : next;
        },
      ];
    },
    request,
    window: { confirm },
    formatBytes: String,
    runtimeRequirements: (values) => values.join(","),
    useModelExportTask: () => ({
      transferId: taskId,
      setTransferId: (id) => (taskId = id),
      cancelExport: async () => {},
    }),
  });
  const api = {
    render() {
      cursor = 0;
      return hook({
        open: view.current.open,
        view,
        putText: (...args) => texts.push(args),
        refreshInventory: async () => {
          refreshed++;
        },
      });
    },
    view,
    texts,
    get refreshed() {
      return refreshed;
    },
    close() {
      view.current = { open: false, revision: view.current.revision + 1 };
    },
  };
  return api;
}
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
const file = () => new File(["synthetic"], "synthetic.localcortex-models");

test("preview selects only eligible models and ignores closed or dismissed responses", async () => {
  const waiting = deferred();
  let delay = false;
  const h = harness(() =>
    delay
      ? waiting.promise
      : Promise.resolve({
          models: [
            { id: "synthetic-a", selectable: true },
            { id: "synthetic-b", selectable: false },
          ],
          total_unique_size: 12,
        }),
  );
  await h.render().previewExport();
  assert.deepEqual(h.render().selected, ["synthetic-a"]);
  assert.equal(h.render().exportSize, 12);
  delay = true;
  const pending = h.render().previewExport();
  h.render().dismissPreview();
  h.close();
  waiting.resolve({ models: [{ id: "stale", selectable: true }] });
  await pending;
  assert.equal(h.render().previewModels, null);
});
test("early-close export acceptance survives reopening and duplicate submission", async () => {
  const waiting = deferred();
  let creates = 0;
  const h = harness((url) =>
    url.endsWith("export-preview")
      ? Promise.resolve({ models: [{ id: "synthetic", selectable: true }] })
      : (creates++, waiting.promise),
  );
  await h.render().previewExport();
  const transfer = h.render();
  const a = transfer.createExport();
  const b = transfer.createExport();
  assert.equal(a, b);
  h.close();
  waiting.resolve({ task_id: "synthetic-task" });
  await a;
  h.view.current.open = true;
  assert.equal(h.render().transferId, "synthetic-task");
  assert.equal(creates, 1);
  assert.equal(h.render().previewModels, null);
  await assert.rejects(h.render().importBundle(file()), /Дождитесь завершения экспорта/);
  assert.equal(creates, 1);
});
for (const mode of ["dismiss", "close", "error"])
  test(`inspect upload cleanup on ${mode}`, async () => {
    const waiting = deferred();
    const calls = [];
    const h = harness(
      async (url, options) => {
        calls.push([url, options?.method]);
        if (url.endsWith("import-inspect")) return waiting.promise;
        if (url.endsWith("imports")) throw new Error("synthetic failure");
        return {};
      },
      () => mode !== "dismiss",
    );
    const pending = h.render().importBundle(file());
    if (mode === "close") h.close();
    waiting.resolve({ upload_id: "synthetic-upload", models: [] });
    if (mode === "error") await assert.rejects(pending, /synthetic failure/);
    else await pending;
    assert.ok(
      calls.some(([url, method]) => url.endsWith("synthetic-upload") && method === "DELETE"),
    );
  });
test("import completion refreshes global inventory after close and suppresses stale status", async () => {
  const waiting = deferred();
  const h = harness((url) =>
    url.endsWith("import-inspect")
      ? Promise.resolve({ upload_id: "synthetic-upload" })
      : waiting.promise,
  );
  const pending = h.render().importBundle(file());
  await Promise.resolve();
  await Promise.resolve();
  h.close();
  waiting.resolve({ published_files: 1 });
  await pending;
  assert.equal(h.refreshed, 1);
  assert.ok(!h.texts.some(([, text]) => text.includes("Импорт завершён")));
});
