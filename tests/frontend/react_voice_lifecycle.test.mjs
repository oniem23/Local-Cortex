import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test, { afterEach } from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixtureUrl =
  moduleUrl(`export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment='fragment';export const VoiceModelMenu=()=>null;export const errorMessage=e=>e.message;
export const delay=(_ms,signal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));`);
let code = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/tools/VoiceRecorder.tsx", import.meta.url),
      "utf8",
    ),
    "VoiceRecorder.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixtureUrl)}`);
const { VoiceRecorder } = await import(moduleUrl(code));
const { setRequest } = await import(fixtureUrl);
const prior = new Map(
  ["navigator", "MediaRecorder", "window"].map((key) => [
    key,
    Object.getOwnPropertyDescriptor(globalThis, key),
  ]),
);
afterEach(() => {
  hooks.cleanup();
  for (const [key, descriptor] of prior) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
});
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const button = (tree, label) =>
  nodes(tree).find((n) => n.type === "button" && n.props["aria-label"] === label) ||
  nodes(tree).find((n) => n.type === "button" && n.props.children === label);
const render = (props) => {
  hooks.begin();
  const tree = VoiceRecorder({ profileId: 7001, model: "synthetic-model", ...props });
  hooks.flush();
  return tree;
};
function setup(getUserMedia, handler = () => Promise.resolve({})) {
  hooks.reset();
  const devices = [];
  const calls = [];
  setRequest((url, options) => {
    calls.push({ url, options });
    return handler(url, options);
  });
  class Recorder {
    static isTypeSupported() {
      return true;
    }
    state = "inactive";
    mimeType = "audio/webm";
    constructor(stream) {
      this.stream = stream;
      devices.push(this);
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({
        data: new Blob(["synthetic recorded bytes"], { type: "audio/webm" }),
      });
      this.onstop?.();
    }
  }
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { mediaDevices: { getUserMedia } },
  });
  Object.defineProperty(globalThis, "MediaRecorder", { configurable: true, value: Recorder });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { setInterval: () => 0 },
  });
  return { devices, calls };
}
const media = () => {
  let stops = 0;
  return {
    getTracks: () => [
      {
        stop() {
          stops++;
        },
      },
    ],
    stops: () => stops,
  };
};

test("React dictation cancelled during permission setup stops the later stream", async () => {
  const permission = deferred();
  const { devices, calls } = setup(() => permission.promise);
  let tree = render({ compact: true });
  button(tree, "Записать голос").props.onClick();
  tree = render({ compact: true });
  assert.equal(button(tree, "Отменить распознавание").props.disabled, undefined);
  button(tree, "Отменить распознавание").props.onClick();
  const stream = media();
  permission.resolve(stream);
  await setImmediate();
  assert.equal(devices.length, 0);
  assert.ok(stream.stops() > 0);
  assert.equal(calls.length, 0);
});
test("React dictation early cancel stops late accepted task without appending text", async () => {
  const accepted = deferred(),
    stream = media(),
    texts = [];
  const { calls } = setup(
    () => Promise.resolve(stream),
    (url) => (url === "/transcribe/tasks" ? accepted.promise : Promise.resolve({})),
  );
  let tree = render({ onTextReady: (text) => texts.push(text) });
  button(tree, "Записать голос").props.onClick();
  await setImmediate();
  tree = render({ onTextReady: (text) => texts.push(text) });
  button(tree, "Остановить запись").props.onClick();
  await setImmediate(); // Readiness check has passed; task acceptance is still pending.
  tree = render({ onTextReady: (text) => texts.push(text) });
  button(tree, "Отменить распознавание").props.onClick();
  accepted.resolve({
    id: "synthetic-voice-task",
    state: "completed",
    result: { text: "Stale synthetic text" },
  });
  await setImmediate();
  assert.deepEqual(texts, []);
  assert.ok(calls.some((call) => call.url === "/transcribe/tasks/synthetic-voice-task/cancel"));
  assert.ok(stream.stops() > 0);
});
test("React dictation unmount releases recording tracks without sending audio", async () => {
  const stream = media();
  const { devices, calls } = setup(() => Promise.resolve(stream));
  const tree = render();
  button(tree, "Записать голос").props.onClick();
  await setImmediate();
  assert.equal(devices[0].state, "recording");
  hooks.cleanup();
  assert.equal(devices[0].state, "inactive");
  assert.ok(stream.stops() > 0);
  assert.equal(calls.length, 0);
});

test("React successful dictation delivers the result to the composer callback", async () => {
  const texts = [];
  const { devices } = setup(
    async () => media(),
    async (url) =>
      url === "/whisper/models"
        ? { items: [{ name: "synthetic-model", ready: true }] }
        : { id: "synthetic-task", state: "completed", result: { text: "Synthetic spoken text" } },
  );
  let tree = render({ compact: true, onTextReady: (text) => texts.push(text) });
  button(tree, "Записать голос").props.onClick();
  await setImmediate();
  devices[0].stop();
  await setImmediate();
  assert.deepEqual(texts, ["Synthetic spoken text"]);
});
test("React dictation exposes unready model errors instead of uploading audio silently", async () => {
  const errors = [],
    texts = [];
  const { devices, calls } = setup(
    async () => media(),
    async () => ({ items: [{ name: "synthetic-model", ready: false }] }),
  );
  const tree = render({
    compact: true,
    onError: (error) => errors.push(error),
    onTextReady: (text) => texts.push(text),
  });
  button(tree, "Записать голос").props.onClick();
  await setImmediate();
  devices[0].stop();
  await setImmediate();
  assert.match(errors[0], /не готова/);
  assert.equal(
    calls.some((call) => call.url === "/transcribe/tasks"),
    false,
  );
  assert.deepEqual(texts, []);
});
test("React empty completed dictation reports an error and never claims success", async () => {
  const errors = [],
    texts = [];
  const { devices } = setup(
    async () => media(),
    async (url) =>
      url === "/whisper/models"
        ? {}
        : { id: "synthetic-task", state: "completed", result: { text: " " } },
  );
  const tree = render({
    compact: true,
    onError: (error) => errors.push(error),
    onTextReady: (text) => texts.push(text),
  });
  button(tree, "Записать голос").props.onClick();
  await setImmediate();
  devices[0].stop();
  await setImmediate();
  assert.match(errors[0], /пустой текст/);
  assert.deepEqual(texts, []);
});
