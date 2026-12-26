import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import {
  downloadActive,
  downloadCards,
  downloadCardKey,
  downloadProgress,
  mergeDownloads,
} from "../../react/src/features/settings/modelOperations.ts";
const url = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixtures = url(
  `export default new Proxy({}, {get:(_,key)=>key});export const Button="button";export const useState=value=>[value,()=>{}];export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment='fragment';`,
);
async function component(path) {
  let code = (
    await transformWithOxc(await readFile(new URL(path, import.meta.url), "utf8"), path, {
      jsx: { runtime: "automatic" },
    })
  ).code;
  code = code
    .replace('from "../../components/Button"', `from ${JSON.stringify(fixtures)}`)
    .replace(/from "[^"\n]+\.module\.css"/g, `from ${JSON.stringify(fixtures)}`)
    .replace(/from "(?:react|react\/jsx-runtime)"/g, `from ${JSON.stringify(fixtures)}`)
    .replace(
      /from "\.\/modelOperations"/g,
      `from ${JSON.stringify(new URL("../../react/src/features/settings/modelOperations.ts", import.meta.url).href)}`,
    );
  return import(url(code));
}
const { ModelLibrary } = await component("../../react/src/features/model-library/ModelLibrary.tsx");
const { SettingsDownloads } = await component(
  "../../react/src/features/settings/SettingsDownloads.tsx",
);
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const buttons = (tree) => nodes(tree).filter((node) => node.type === "button");

test("A downloaded Whisper model without a ready runtime can be prepared/deleted but cannot be selected", () => {
  const tree = ModelLibrary({
    items: [
      { name: "synthetic-whisper", installed: true, ready: false, runtime: { installed: true } },
    ],
    onSelect() {},
    onDownload() {},
    onDelete() {},
  });
  assert.ok(buttons(tree).some((node) => node.props.children === "Подготовить"));
  assert.ok(buttons(tree).some((node) => node.props.children === "Удалить"));
  assert.ok(!buttons(tree).some((node) => node.props.children === "Выбрать"));
});

test("Catalog actions for a target are disabled for the lifetime of its download", () => {
  const tree = ModelLibrary({
    items: [{ id: "synthetic-model", installed: true }],
    pending: ["synthetic-model"],
    onSelect() {},
    onUpdate() {},
    onDelete() {},
  });
  assert.ok(buttons(tree).length);
  assert.ok(buttons(tree).every((node) => node.props.disabled));
});

test("An accepted task stays visible before inventory catches up; observed completion replaces it", () => {
  const accepted = {
    source: "chat",
    task_id: "synthetic-task",
    model: "synthetic-model",
    state: "pending",
  };
  assert.deepEqual(mergeDownloads([], [accepted]), [accepted]);
  const completed = { ...accepted, state: "completed" };
  const merged = mergeDownloads([completed], [accepted]);
  assert.equal(merged.length, 1);
  assert.equal(downloadActive(merged[0]), false);
  assert.equal(mergeDownloads([{ ...completed, source: "asr" }], [accepted]).length, 2);
});

test("Unknown download progress is indeterminate; real bytes and terminal completion yield percentages", () => {
  assert.equal(downloadProgress({ state: "running" }), null);
  assert.equal(downloadProgress({ percent: NaN }), null);
  assert.equal(downloadProgress({ completed: 25, total: 100 }), 25);
  assert.equal(downloadProgress({ state: "completed" }), 100);
  const tree = SettingsDownloads({
    items: [
      { source: "tts", id: "synthetic-voice-task", voice_key: "synthetic-voice", state: "running" },
    ],
    busy: false,
    onCancel() {},
    onRetry() {},
  });
  assert.equal(
    nodes(tree).find((n) => n.props?.role === "progressbar").props["aria-valuenow"],
    undefined,
  );
  assert.ok(!buttons(tree).some((n) => n.props.children === "Остановить"));
});

test("An active target shows only its current operation and no stale retry button", () => {
  const tree = SettingsDownloads({
    items: [
      { source: "chat", task_id: "old", model: "synthetic-model", state: "canceled" },
      { source: "chat", task_id: "new", model: "synthetic-model", state: "pending" },
    ],
    busy: false,
    onCancel() {},
    onRetry() {},
  });
  assert.equal(
    buttons(tree).some((n) => n.props.children === "Продолжить загрузку"),
    false,
  );
  assert.equal(nodes(tree).filter((n) => n.type === "article").length, 1);
});

test("A local catalog entry without an available runtime voice cannot be selected", () => {
  const tree = ModelLibrary({
    items: [
      {
        key: "synthetic-voice-key",
        installed: true,
        available: false,
        installed_voice_ids: ["synthetic-voice"],
      },
    ],
    onSelect() {},
    onDelete() {},
  });
  assert.equal(buttons(tree).find((n) => n.props.children === "Выбрать").props.disabled, true);
  assert.equal(buttons(tree).find((n) => n.props.children === "Удалить").props.disabled, false);
});

test("ASR runtime preparation is indeterminate after file download and errors never show 100 percent", () => {
  assert.equal(
    downloadProgress({
      source: "asr",
      state: "running",
      percent: null,
      downloaded_bytes: 10,
      total_bytes: 10,
    }),
    null,
  );
  assert.equal(downloadProgress({ source: "asr", state: "error", percent: 100 }), null);
  assert.equal(downloadProgress({ source: "asr", state: "completed", percent: null }), 100);
});

test("Retries replace the same provider/model card and use the current task for cancellation", () => {
  const old = {
    source: "chat",
    model: "synthetic-model",
    task_id: "old",
    state: "cancelled",
    started_at: 100,
  };
  const pending = { ...old, task_id: "new", state: "pending", created_at: 200, started_at: null };
  const cards = downloadCards(mergeDownloads([old], [pending]));
  assert.equal(cards.length, 1);
  assert.equal(cards[0].task_id, "new");
  assert.equal(downloadCardKey(old), downloadCardKey(pending));
  let cancelled;
  const tree = SettingsDownloads({
    items: [old, pending],
    busy: false,
    onCancel: (id) => (cancelled = id),
    onRetry() {},
  });
  buttons(tree)
    .find((node) => node.props.children === "Остановить")
    .props.onClick();
  assert.equal(cancelled, "new");
});
test("Latest terminal attempt survives inventory reload without collapsing other providers/models", () => {
  const old = { source: "asr", model: "tiny", task_id: "old", state: "error", started_at: 100 };
  const latest = { ...old, task_id: "new", state: "completed", started_at: 200 };
  const another = { ...latest, model: "small", task_id: "another" };
  const otherProvider = { ...latest, source: "chat", task_id: "chat" };
  for (const items of [
    [old, latest, another, otherProvider],
    [otherProvider, another, latest, old],
  ]) {
    const cards = downloadCards(items);
    assert.equal(cards.length, 3);
    assert.equal(
      cards.find((item) => item.source === "asr" && item.model === "tiny").task_id,
      "new",
    );
  }
});
test("An active attempt remains visible even when an older error has missing timestamps", () => {
  const active = {
    source: "tts",
    voice_key: "synthetic-voice",
    task_id: "active",
    state: "running",
  };
  const error = { ...active, task_id: "old", state: "error" };
  assert.deepEqual(downloadCards([active, error]), [active]);
});
