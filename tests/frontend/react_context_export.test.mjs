import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test, { afterEach } from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixturesUrl =
  moduleUrl(`export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment='fragment';export const errorMessage=e=>e.message;
export const delay=(_ms,signal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));`);
let code = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/tools/VisionRagTool.tsx", import.meta.url),
      "utf8",
    ),
    "VisionRagTool.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixturesUrl)}`);
const { VisionRagTool } = await import(moduleUrl(code));
const { setRequest } = await import(fixturesUrl);
afterEach(() => hooks.cleanup());
const source = {
  kind: "chat",
  messageId: 71,
  title: "Synthetic title",
  text: " Synthetic edited text ",
};
const values = { profileId: 7001, sessionId: "synthetic-session", source };
const render = (props = values) => {
  hooks.begin();
  const tree = VisionRagTool(props);
  hooks.flush();
  return tree;
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const save = (tree) =>
  nodes(tree)
    .find((n) => n.type === "button")
    .props.onClick();
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

test("React context export sends exact scoped edited text to matching endpoint", async () => {
  for (const kind of ["chat", "vision"]) {
    hooks.reset();
    const calls = [];
    let saved = 0;
    setRequest(async (...args) => {
      calls.push(args);
      return {};
    });
    save(render({ ...values, source: { ...source, kind }, onSaved: () => saved++ }));
    await setImmediate();
    assert.equal(calls[0][0], `/rag/${kind}-contexts`);
    assert.deepEqual(calls[0][1].body, {
      profile_id: 7001,
      session_id: "synthetic-session",
      message_id: 71,
      title: "Synthetic title",
      text: "Synthetic edited text",
    });
    assert.equal(saved, 1);
    hooks.cleanup();
  }
});
test("React context export ignores accepted response after unmount", async () => {
  hooks.reset();
  const result = deferred();
  let saved = 0,
    signal;
  setRequest((_url, options) => {
    signal = options.signal;
    return result.promise;
  });
  save(render({ ...values, onSaved: () => saved++ }));
  hooks.cleanup();
  assert.equal(signal.aborted, true);
  result.resolve({});
  await setImmediate();
  assert.equal(saved, 0);
});
test("React context export does not notify another visible scope", async () => {
  hooks.reset();
  const result = deferred();
  let saved = 0;
  setRequest(() => result.promise);
  save(render({ ...values, onSaved: () => saved++ }));
  render({ ...values, profileId: 7002 });
  result.resolve({});
  await setImmediate();
  assert.equal(saved, 0);
});
