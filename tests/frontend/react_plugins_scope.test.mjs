import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test, { afterEach } from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixturesUrl =
  moduleUrl(`export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const McpTechnicalDetails=()=>null;export const privilegedRequest=request;export const Switch="input";export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment='fragment';export const errorMessage=e=>e.message;
export const delay=(_ms,signal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));`);
let code = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/PluginSettings.tsx", import.meta.url),
      "utf8",
    ),
    "PluginSettings.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixturesUrl)}`);
const { PluginSettings } = await import(moduleUrl(code));
const { setRequest } = await import(fixturesUrl);
afterEach(() => hooks.cleanup());
const alpha = { profileId: 7001, sessionId: "synthetic-alpha" },
  beta = { profileId: 7002, sessionId: "synthetic-beta" };
const action = (props, id) => ({
  ...props,
  profile_id: props.profileId,
  session_id: props.sessionId,
  id,
  operation: "Synthetic operation",
  status: "pending",
  preview: `Synthetic preview ${id}`,
});
const render = (props = alpha) => {
  hooks.begin();
  const tree = PluginSettings(props);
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

test("React MCP preview is hidden immediately when scope changes", async () => {
  hooks.reset();
  setRequest(async (url) =>
    url === "/plugins" ? {} : { actions: [action(alpha, "alpha-action")] },
  );
  button(render(), "Обновить действия").props.onClick();
  await setImmediate();
  button(render(), "Просмотреть").props.onClick();
  assert.ok(
    nodes(render()).some(
      (n) => n.type === "pre" && n.props.children === "Synthetic preview alpha-action",
    ),
  );
  const staleConfirm = button(render(), "Подтвердить действие");
  let decisions = 0;
  setRequest(async () => {
    decisions++;
    return {};
  });
  const tree = render(beta);
  assert.equal(
    nodes(tree).some((n) => n.type === "pre"),
    false,
  );
  staleConfirm.props.onClick();
  await setImmediate();
  assert.equal(decisions, 0);
});
test("React MCP late old actions cannot replace current scope snapshot or busy", async () => {
  hooks.reset();
  const old = deferred(),
    fresh = deferred();
  setRequest((url) =>
    url === "/plugins" ? Promise.resolve({}) : url.includes("7001") ? old.promise : fresh.promise,
  );
  button(render(), "Обновить действия").props.onClick();
  render(beta);
  button(render(beta), "Обновить действия").props.onClick();
  old.resolve({ actions: [action(alpha, "alpha-action")] });
  await setImmediate();
  assert.equal(button(render(beta), "Обновить действия").props.disabled, true);
  fresh.resolve({ actions: [action(beta, "beta-action")] });
  await setImmediate();
  assert.ok(button(render(beta), "Просмотреть"));
  button(render(beta), "Просмотреть").props.onClick();
  assert.ok(
    nodes(render(beta)).some(
      (n) => n.type === "pre" && n.props.children === "Synthetic preview beta-action",
    ),
  );
});
