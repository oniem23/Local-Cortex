import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixtures = moduleUrl(
  `export default new Proxy({}, {get:(_,key)=>key});let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);export const scopeQuery=(p,s)=>'profile_id='+p+'&session_id='+s;export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment="fragment";export const createPortal=node=>node;export const popupPosition=()=>({});export const popupViewport=()=>({});`,
);
let code = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/features/chat/ChatUsage.tsx", import.meta.url), "utf8"),
    "ChatUsage.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(
    /from "(?:react\/jsx-runtime|react-dom|\.\.?\/[^\"]+)"/g,
    `from ${JSON.stringify(fixtures)}`,
  );
const { ChatUsage } = await import(moduleUrl(code));
const { setRequest } = await import(fixtures);
const render = (sessionId = "alpha", supportsThinking = false) => {
  hooks.begin();
  const tree = ChatUsage({ profileId: 7001, sessionId, busy: false, supportsThinking });
  hooks.flush();
  return tree;
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const text = (node) =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : !node || typeof node !== "object"
      ? ""
      : [node.props?.children].flat(Infinity).map(text).join(" ");
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
test("React usage ignores an old session response after the new session loads", async () => {
  hooks.reset();
  const previousDocument = globalThis.document;
  globalThis.document = { addEventListener() {}, removeEventListener() {} };
  const old = deferred(),
    fresh = deferred();
  setRequest((url) => (url.includes("alpha") ? old.promise : fresh.promise));
  try {
    nodes(render())
      .find((n) => n.type === "button")
      .props.onClick();
    render();
    render("beta");
    nodes(render("beta"))
      .find((n) => n.type === "button")
      .props.onClick();
    render("beta");
    fresh.resolve({
      totals: { requests: 1, input_tokens: 222 },
      context: { used_tokens: 22, limit_tokens: 100 },
    });
    await setImmediate();
    assert.match(text(render("beta")), /222/);
    old.resolve({
      totals: { requests: 1, input_tokens: 999 },
      context: { used_tokens: 99, limit_tokens: 100 },
    });
    await setImmediate();
    assert.match(text(render("beta")), /222/);
    assert.doesNotMatch(text(render("beta")), /999/);
  } finally {
    hooks.cleanup();
    globalThis.document = previousDocument;
  }
});

test("React context chart loads without hover and retains data after popup closes", async () => {
  hooks.reset();
  let calls = 0;
  setRequest(async () => {
    calls++;
    return {
      totals: { requests: 1, input_tokens: 42, output_tokens: 12 },
      context: { used_tokens: 25, limit_tokens: 100 },
    };
  });
  try {
    render();
    await setImmediate();
    const tree = render();
    assert.equal(calls, 1);
    assert.equal(
      nodes(tree).find((n) => n.props?.style?.["--context-progress"] !== undefined).props.style[
        "--context-progress"
      ],
      "25%",
    );
    assert.equal(
      nodes(tree).some((n) => n.props?.role === "status"),
      false,
    );
  } finally {
    hooks.cleanup();
  }
});

test("React usage shows plain token counts and gates Thinking by model capability", async () => {
  hooks.reset();
  const previousDocument = globalThis.document;
  globalThis.document = { addEventListener() {}, removeEventListener() {} };
  setRequest(async () => ({
    totals: { requests: 1, input_tokens: 42, output_tokens: 12, thinking_tokens: 7 },
    context: { used_tokens: 25, limit_tokens: 100 },
  }));
  try {
    render();
    await setImmediate();
    nodes(render())
      .find((n) => n.type === "button")
      .props.onClick();
    let tree = render();
    assert.doesNotMatch(text(tree), /Thinking/);
    assert.doesNotMatch(text(tree), /Нет данных/);
    tree = render("alpha", true);
    assert.match(text(tree), /Thinking:.*7/);
  } finally {
    hooks.cleanup();
    globalThis.document = previousDocument;
  }
});
