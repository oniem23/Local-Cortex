import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { stripTypeScriptTypes } from "node:module";
import { transformWithOxc } from "vite";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const hooksUrl = new URL("../helpers/react_hook_harness.mjs", import.meta.url).href;
const fixturesUrl =
  moduleUrl(`import {Tabs,TabPanel,renderTab} from "${new URL("../helpers/react_tabs_fixture.mjs", import.meta.url).href}";export {Tabs,TabPanel};export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const jsx=renderTab;export const jsxs=jsx;export const Fragment='fragment';
export const FilePicker=()=>null;export const Select=()=>null;export const VoiceRecorder=()=>null;export const AsrHistory=()=>null;export const HighlightedText=()=>null;
export const errorMessage=e=>e.message;export const formatAsrStructured=()=>'';export const copyText=async()=>{};export const delay=async()=>{};`);
const code = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/features/tools/AsrTool.tsx", import.meta.url), "utf8"),
    "AsrTool.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const dropUrl = moduleUrl(
  stripTypeScriptTypes(
    await readFile(new URL("../../react/src/features/chat/fileDrop.ts", import.meta.url), "utf8"),
  ),
);
const sidebarCode = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/SidebarPanel.tsx", import.meta.url), "utf8"),
    "SidebarPanel.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const sidebarUrl = moduleUrl(
  sidebarCode
    .replace(/from "[^"\n]+\.module\.css"/g, `from ${JSON.stringify(fixturesUrl)}`)
    .replace(/from "react\/jsx-runtime"/g, `from ${JSON.stringify(fixturesUrl)}`),
);
const rewritten = code
  .replace('from "../../components/SidebarPanel"', `from ${JSON.stringify(sidebarUrl)}`)
  .replace('from "../chat/fileDrop"', `from ${JSON.stringify(dropUrl)}`)
  .replace(
    'from "../../shared/storage"',
    `from ${JSON.stringify(new URL("../../react/src/shared/storage.ts", import.meta.url).href)}`,
  )
  .replace(/from "react"/g, `from ${JSON.stringify(hooksUrl)}`)
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixturesUrl)}`);
const { AsrTool } = await import(moduleUrl(rewritten));
const hooks = await import(hooksUrl);
const { setRequest } = await import(fixturesUrl);
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const file = () =>
  new File(["synthetic audio placeholder"], "synthetic.wav", { type: "audio/wav" });
function render(props) {
  hooks.begin();
  const tree = AsrTool(props);
  hooks.flush();
  return tree;
}
function nodes(node) {
  if (!node || typeof node !== "object") return [];
  return [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
}
function setup() {
  hooks.reset();
  const calls = [];
  const accepted = deferred();
  setRequest((url, options) => {
    calls.push({ url, options });
    if (url === "/transcribe/tasks") return accepted.promise;
    if (url.endsWith("/cancel"))
      return Promise.resolve({ id: "synthetic-asr-task", state: "cancelled" });
    return Promise.resolve(
      url === "/whisper/models" ? { models: ["synthetic-model"] } : { transcripts: [] },
    );
  });
  return { calls, accepted };
}

test("React ASR accepted file starts once after StrictMode probe and uses profile model", async () => {
  const { calls, accepted } = setup();
  let consumed = 0;
  const props = {
    profileId: 7001,
    sessionId: null,
    initialFile: file(),
    preferences: { studio_model: "synthetic-model" },
    onFileConsumed: () => consumed++,
  };
  render(props);
  hooks.cleanup();
  hooks.strictSetup();
  await setImmediate();
  const starts = calls.filter((c) => c.url === "/transcribe/tasks");
  assert.equal(starts.length, 1);
  assert.equal(consumed, 1);
  assert.equal(starts[0].options.body.get("model"), "synthetic-model");
  hooks.cleanup();
  accepted.resolve({ id: "synthetic-asr-task", state: "generating" });
  await setImmediate();
  assert.equal(
    calls.filter((c) => c.url === "/transcribe/tasks/synthetic-asr-task/cancel").length,
    1,
  );
});

test("React ASR Stop before acceptance cancels the later accepted task", async () => {
  const { calls, accepted } = setup();
  const props = { profileId: 7001, sessionId: null, initialFile: file(), onFileConsumed: () => {} };
  render(props);
  await setImmediate();
  const tree = render({ ...props, initialFile: undefined });
  const stop = nodes(tree).find((n) => n.type === "button" && n.props.children === "Остановить");
  assert.ok(stop);
  stop.props.onClick();
  await setImmediate();
  accepted.resolve({ id: "synthetic-asr-task", state: "generating" });
  await setImmediate();
  assert.equal(
    calls.filter((c) => c.url === "/transcribe/tasks/synthetic-asr-task/cancel").length,
    1,
  );
  hooks.cleanup();
});

test("React ASR media drop requires confirmation and rejects image/mixed payloads", async () => {
  const { calls, accepted } = setup();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  let approved = false;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { confirm: () => approved },
  });
  try {
    const tree = render({ profileId: 7001, sessionId: null });
    const event = (files) => ({
      preventDefault() {},
      stopPropagation() {},
      dataTransfer: { files, items: [] },
    });
    tree.props.onDrop(event([file()]));
    await setImmediate();
    assert.equal(calls.filter((call) => call.url === "/transcribe/tasks").length, 0);
    approved = true;
    tree.props.onDrop(event([new File(["synthetic"], "synthetic.png", { type: "image/png" })]));
    tree.props.onDrop(event([file(), file()]));
    await setImmediate();
    assert.equal(calls.filter((call) => call.url === "/transcribe/tasks").length, 0);
    tree.props.onDrop(event([file()]));
    await setImmediate();
    assert.equal(calls.filter((call) => call.url === "/transcribe/tasks").length, 1);
    hooks.cleanup();
    accepted.resolve({ id: "synthetic-asr-task", state: "cancelled" });
    await setImmediate();
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else delete globalThis.window;
  }
});

test("React ASR opens history on entry and restores the saved analysis mode", () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map([
    ["localcortex_simple_asr_history_collapsed", "1"],
    ["localcortex_simple_asr_analysis_mode", "summary"],
  ]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  try {
    setup();
    const tree = render({ profileId: 7001, sessionId: null });
    assert.ok(
      nodes(tree).some((n) => n.props?.id === "asr-history-sidebar" && n.props.collapsed === false),
    );
    assert.equal(values.get("localcortex_simple_asr_analysis_mode"), "summary");
    nodes(tree)
      .find((n) => n.props?.id === "asr-history-sidebar")
      .props.onToggle();
    render({ profileId: 7001, sessionId: null });
    assert.equal(values.get("localcortex_simple_asr_history_collapsed"), "1");
  } finally {
    hooks.cleanup();
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  }
});

test("React ASR does not restore unavailable Full mode and blocks mode changes while busy", async () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => "full", setItem() {} },
  });
  try {
    const { accepted } = setup();
    let tree = render({ profileId: 7001, sessionId: null, fullAnalysisEnabled: false });
    assert.ok(nodes(tree).some((n) => n.props?.value === "smart_summary"));
    // A pending transcription locks the mode picker as well as the Run button.
    const props = {
      profileId: 7001,
      sessionId: null,
      fullAnalysisEnabled: false,
      initialFile: file(),
      preferences: { studio_model: "synthetic-model" },
    };
    render(props);
    await setImmediate();
    tree = render(props);
    assert.ok(
      nodes(tree).some((n) => n.props?.value === "smart_summary" && n.props.disabled === true),
    );
    hooks.cleanup();
    accepted.resolve({ id: "synthetic-asr-task", state: "cancelled" });
    await setImmediate();
  } finally {
    hooks.cleanup();
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  }
});

test("React ASR runs the selected analysis route with the matching preset", async () => {
  setup();
  const item = {
    id: 101,
    name: "Synthetic history",
    content: "Synthetic transcript",
    profile_id: 7001,
  };
  const requests = [];
  setRequest(async (url, options) => {
    requests.push({ url, options });
    if (url.includes("/pipeline/latest")) throw new Error("No previous analysis");
    if (url.includes("/pipeline")) return { id: 11, summary: "Synthetic summary" };
    if (url.startsWith("/transcripts/101")) return item;
    if (url.startsWith("/transcripts?")) return { transcripts: [item] };
    return { models: [] };
  });
  const props = { profileId: 7001, sessionId: null };
  try {
    render(props);
    await setImmediate();
    let tree = render(props);
    nodes(tree)
      .find((n) => n.props?.onRename && n.props?.items)
      .props.onSelect(item);
    await setImmediate();
    tree = render(props);
    assert.ok(tree.props.className.includes("history-collapsed"));
    let mode = nodes(tree).find((n) => n.props?.value === "smart_summary");
    mode.props.onChange({ target: { value: "summary" } });
    tree = render(props);
    nodes(tree)
      .find((n) => n.type === "button" && n.props.children === "Запустить анализ")
      .props.onClick();
    await setImmediate();
    let action = requests.find((r) => r.url.includes("/pipeline") && r.options?.method === "POST");
    assert.equal(action.options.body.action, "summary");
    assert.equal(action.options.body.preset, "fast");
    tree = render(props);
    nodes(tree)
      .find((n) => n.props?.value === "summary" && n.props?.onChange)
      .props.onChange({ target: { value: "smart_summary" } });
    tree = render(props);
    nodes(tree)
      .find((n) => n.type === "button" && n.props.children === "Запустить анализ")
      .props.onClick();
    await setImmediate();
    action = requests
      .filter((r) => r.url.includes("/pipeline") && r.options?.method === "POST")
      .at(-1);
    assert.equal(action.options.body.action, "smart_summary");
    assert.equal(action.options.body.preset, "balanced");
  } finally {
    hooks.cleanup();
  }
});

test("React ASR has no workflow strip while keeping the analysis mode controls", () => {
  setup();
  try {
    const tree = render({ profileId: 7001, sessionId: null });
    assert.equal(
      nodes(tree).some((n) => n.props?.className === "asr-workflow"),
      false,
    );
    assert.ok(
      nodes(tree).some((n) => n.type === "button" && n.props.children === "Запустить анализ"),
    );
  } finally {
    hooks.cleanup();
  }
});

test("ASR tabs retain draft state and panel IDs across tab and inventory updates", async () => {
  const { accepted } = setup();
  const props = { profileId: 7001, sessionId: null };
  try {
    let tree = render(props);
    const editor = () =>
      nodes(tree).find((n) => n.type === "textarea" && n.props["aria-label"] === "Транскрипт");
    const tabs = () => nodes(tree).filter((n) => n.props?.role === "tab");
    editor().props.onChange({ target: { value: "Synthetic retained transcript" } });
    tree = render(props);
    const ids = tabs().map((n) => n.props.id);
    tabs()
      .find((n) => n.props.children === "Задачи")
      .props.onClick();
    tree = render({ ...props, inventoryRevision: 2 });
    assert.equal(editor().props.value, "Synthetic retained transcript");
    assert.deepEqual(
      tabs().map((n) => n.props.id),
      ids,
    );
    assert.equal(tabs().find((n) => n.props["aria-selected"]).props.children, "Задачи");
    for (const tab of tabs()) {
      const panel = nodes(tree).find((n) => n.props?.id === tab.props["aria-controls"]);
      assert.equal(panel?.props.role, "tabpanel");
      assert.equal(panel.props["aria-labelledby"], tab.props.id);
      assert.equal(panel.props.hidden, !tab.props["aria-selected"]);
    }
    tabs()
      .find((n) => n.props.children === "Текст")
      .props.onClick();
    tree = render(props);
    assert.equal(editor().props.value, "Synthetic retained transcript");
    await setImmediate();
  } finally {
    accepted.resolve({});
    hooks.cleanup();
  }
});
