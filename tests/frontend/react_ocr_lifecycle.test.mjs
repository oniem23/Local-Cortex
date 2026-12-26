import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test, { afterEach } from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixturesUrl =
  moduleUrl(`export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const FilePicker="FilePicker";export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment='fragment';export const errorMessage=e=>e.message;
export const delay=(_ms,signal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));`);
let code = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/features/tools/OcrTool.tsx", import.meta.url), "utf8"),
    "OcrTool.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixturesUrl)}`);
const { OcrTool } = await import(moduleUrl(code));
const { setRequest } = await import(fixturesUrl);
afterEach(() => hooks.cleanup());
const render = (props = {}) => {
  hooks.begin();
  const tree = OcrTool(props);
  hooks.flush();
  return tree;
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const button = (tree, label) =>
  nodes(tree).find((n) => n.type === "button" && n.props.children === label);
const pick = (tree) =>
  nodes(tree)
    .find((n) => n.type === "FilePicker")
    .props.onChange({
      target: {
        files: [new File(["synthetic image"], "synthetic.png", { type: "image/png" })],
        value: "",
      },
    });
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

test("React OCR stopped response cannot replace a newer extraction", async () => {
  hooks.reset();
  const old = deferred(),
    fresh = deferred();
  let count = 0;
  setRequest(() => (++count === 1 ? old.promise : fresh.promise));
  pick(render());
  button(render(), "Прекратить ожидание").props.onClick();
  pick(render());
  old.resolve({ text: "Old synthetic text" });
  await setImmediate();
  assert.ok(button(render(), "Прекратить ожидание"));
  fresh.resolve({ text: " Fresh synthetic text " });
  await setImmediate();
  const text = nodes(render()).find((n) => n.type === "textarea").props.value;
  assert.equal(text, "Fresh synthetic text");
});
test("React OCR unmount aborts waiting and edited text is trimmed on insert/send", async () => {
  hooks.reset();
  const response = deferred();
  let signal;
  const inserted = [],
    sent = [];
  setRequest((_url, options) => {
    signal = options.signal;
    return response.promise;
  });
  const props = {
    onTextReady: (text) => inserted.push(text),
    onSendText: (text) => sent.push(text),
  };
  pick(render(props));
  response.resolve({ text: "Synthetic OCR" });
  await setImmediate();
  nodes(render(props))
    .find((n) => n.type === "textarea")
    .props.onChange({ target: { value: " Edited synthetic text " } });
  button(render(props), "Вставить в промпт").props.onClick();
  button(render(props), "Отправить в чат").props.onClick();
  assert.deepEqual(inserted, ["Edited synthetic text"]);
  assert.deepEqual(sent, inserted);
  const pending = deferred();
  setRequest((_url, options) => {
    signal = options.signal;
    return pending.promise;
  });
  pick(render(props));
  hooks.cleanup();
  assert.equal(signal.aborted, true);
  pending.resolve({ text: "Unmounted result" });
  await setImmediate();
});
