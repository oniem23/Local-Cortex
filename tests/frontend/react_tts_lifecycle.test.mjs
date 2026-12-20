import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test, { afterEach } from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixturesUrl =
  moduleUrl(`export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment='fragment';export const Select=()=>null;export const errorMessage=e=>e.message;
export const delay=(_ms,signal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));`);
let code = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/features/tools/TtsTool.tsx", import.meta.url), "utf8"),
    "TtsTool.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    'from "../../shared/storage"',
    `from ${JSON.stringify(new URL("../../react/src/shared/storage.ts", import.meta.url).href)}`,
  )
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixturesUrl)}`);
const { TtsTool } = await import(moduleUrl(code));
const { setRequest } = await import(fixturesUrl);
const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
afterEach(() => {
  hooks.cleanup();
  if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
  else delete globalThis.window;
});
const props = {
  profileId: 7001,
  preferences: { voice_id: "synthetic-voice" },
  latestAssistantText: "Synthetic speech",
  visible: true,
};
const render = (values = props) => {
  hooks.begin();
  const tree = TtsTool(values);
  hooks.flush();
  return tree;
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const button = (tree, label) =>
  nodes(tree).find((n) => n.type === "button" && n.props.children === label);
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function setup(handler) {
  if (!globalThis.window)
    globalThis.window = { location: { origin: "http://synthetic.invalid" }, innerWidth: 1200 };
  hooks.reset();
  const calls = [];
  setRequest((url, options) => {
    calls.push({ url, options });
    if (handler) {
      const result = handler(url, options);
      if (result) return result;
    }
    return Promise.resolve(
      url === "/tts/voices"
        ? { items: [{ id: "synthetic-voice", name: "Synthetic Voice" }] }
        : url === "/tts/history"
          ? { items: [] }
          : { speed_options: [1, 1.5], max_text_chars: 4000 },
    );
  });
  return calls;
}
async function ready() {
  render();
  await setImmediate();
  let tree = render();
  button(tree, "Последний ответ").props.onClick();
  return render();
}

test("React TTS stopped wait ignores late generated result and can generate again", async () => {
  const accepted = deferred();
  let count = 0;
  const calls = setup((url) =>
    url === "/tts/generate"
      ? ++count === 1
        ? accepted.promise
        : Promise.resolve({
            id: "synthetic-next",
            status: "completed",
            text: "Synthetic next",
            base_output_url: "/synthetic-next.wav",
          })
      : null,
  );
  let tree = await ready();
  button(tree, "Озвучить").props.onClick();
  tree = render();
  button(tree, "Прекратить ожидание").props.onClick();
  tree = render();
  assert.equal(button(tree, "Озвучить").props.disabled, false);
  accepted.resolve({
    id: "synthetic-old",
    status: "completed",
    base_output_url: "/synthetic-old.wav",
  });
  await setImmediate();
  tree = render();
  assert.equal(
    nodes(tree).some((n) => n.type === "audio"),
    false,
  );
  button(tree, "Озвучить").props.onClick();
  await setImmediate();
  tree = render();
  assert.equal(nodes(tree).find((n) => n.type === "audio").props.src, "/synthetic-next.wav");
  assert.ok(!calls.some((call) => call.url.includes("/cancel")));
  hooks.cleanup();
});

test("React TTS hide and unmount stop local playback without changing history", async () => {
  const calls = setup((url) =>
    url === "/tts/generate"
      ? Promise.resolve({
          id: "synthetic-audio",
          status: "completed",
          base_output_url: "/synthetic.wav",
        })
      : null,
  );
  let tree = await ready();
  button(tree, "Озвучить").props.onClick();
  await setImmediate();
  tree = render();
  const player = nodes(tree).find((n) => n.type === "audio");
  let pauses = 0;
  player.props.ref.current = {
    pause() {
      pauses++;
    },
    currentTime: 7,
  };
  render({ ...props, visible: false });
  assert.ok(pauses > 0);
  assert.equal(player.props.ref.current.currentTime, 0);
  const before = pauses;
  hooks.cleanup();
  assert.ok(pauses > before);
  assert.ok(!calls.some((c) => c.options?.method === "DELETE"));
});

test("React TTS unmount cancels local polling and ignores a late accepted result", async () => {
  const accepted = deferred();
  const calls = setup((url) => (url === "/tts/generate" ? accepted.promise : null));
  const tree = await ready();
  button(tree, "Озвучить").props.onClick();
  hooks.cleanup();
  accepted.resolve({ id: "synthetic-late", status: "queued" });
  await setImmediate();
  assert.ok(!calls.some((c) => c.url === "/tts/history/synthetic-late"));
});

test("React TTS restores the string speed stored by the profile API", async () => {
  setup();
  const saved = { ...props, preferences: { ...props.preferences, speed: "1.5" } };
  render(saved);
  await setImmediate();
  const tree = render(saved);
  const speed = nodes(tree).find(
    (node) =>
      typeof node.type === "function" &&
      typeof node.props.value === "number" &&
      node.props.onChange,
  );
  assert.equal(speed.props.value, 1.5);
});

test("React TTS does not silently synthesize with a different voice when the saved voice is missing", async () => {
  const calls = setup();
  const missing = { ...props, preferences: { voice_id: "synthetic-removed" } };
  render(missing);
  await setImmediate();
  let tree = render(missing);
  button(tree, "Последний ответ").props.onClick();
  tree = render(missing);
  assert.equal(button(tree, "Озвучить").props.disabled, true);
  button(tree, "Озвучить").props.onClick();
  await setImmediate();
  assert.ok(!calls.some((call) => call.url === "/tts/generate"));
});

test("React TTS saves speed as the string required by the preferences API", async () => {
  const calls = setup();
  const saved = { ...props, preferences: { ...props.preferences, speed: "1.5" } };
  render(saved);
  await setImmediate();
  const tree = render(saved);
  await button(tree, "Сохранить голос и скорость").props.onClick();
  await setImmediate();
  const write = calls.find((call) => call.url.includes("/preferences"));
  assert.equal(write.options.body.tts.speed, "1.5");
  assert.equal(write.options.body.tts.voice_id, "synthetic-voice");
});

test("Refreshing voice inventory does not cancel an active synthesis", async () => {
  const accepted = deferred();
  setup((url) => (url === "/tts/generate" ? accepted.promise : null));
  const tree = await ready();
  button(tree, "Озвучить").props.onClick();
  render({ ...props, inventoryRevision: 1 });
  accepted.resolve({ id: "synthetic-inventory-refresh", status: "completed" });
  await setImmediate();
  const finished = render({ ...props, inventoryRevision: 1 });
  assert.ok(nodes(finished).some((node) => node.props?.children === "Аудио готово."));
});

test("React TTS restores legacy history preference and saves changes", async () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map([["localcortex_simple_tts_history_collapsed", "1"]]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  try {
    setup();
    const tree = render();
    assert.ok(nodes(tree).some((n) => n.type === "button" && n.props.children === "Показать"));
    nodes(tree)
      .find((n) => n.type === "button" && n.props.children === "Показать")
      .props.onClick();
    render();
    assert.equal(values.get("localcortex_simple_tts_history_collapsed"), "");
  } finally {
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  }
});
