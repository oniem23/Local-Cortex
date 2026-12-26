import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";

const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixtures = moduleUrl(
  `export default new Proxy({}, {get:(_,key)=>key});let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);export const errorMessage=e=>e.message;export const jsx=(type,props)=>({type,props});export const jsxs=jsx;`,
);
let code = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/chat/ThinkingControl.tsx", import.meta.url),
      "utf8",
    ),
    "ThinkingControl.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixtures)}`);
const { ThinkingControl } = await import(moduleUrl(code));
const { setRequest } = await import(fixtures);
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];

test("Thinking refresh after settings save preserves the new token override on the next toggle", async () => {
  hooks.reset();
  let saved = { ollama_think: "off", output_tokens: 1024 };
  const writes = [];
  setRequest(async (_url, options) => {
    if (options?.method === "POST") {
      writes.push(options.body);
      saved = options.body;
    }
    return { overrides: { ...saved }, effective: { ...saved } };
  });
  const props = {
    profileId: 7001,
    sessionId: "synthetic-session",
    model: "synthetic-model",
    models: [{ name: "synthetic-model", thinking: { values: [true, false] } }],
    refreshKey: 0,
  };
  const render = () => {
    hooks.begin();
    const tree = ThinkingControl(props);
    hooks.flush();
    return tree;
  };
  try {
    render();
    await setImmediate();
    assert.equal(
      nodes(render()).find((n) => n.props?.children === "Off").props["aria-checked"],
      true,
    );
    // The full settings form changed both values without changing model/scope.
    saved = { ollama_think: "on", output_tokens: 2048 };
    props.refreshKey++;
    render();
    await setImmediate();
    const tree = render();
    assert.equal(nodes(tree).find((n) => n.props?.children === "On").props["aria-checked"], true);
    await nodes(tree)
      .find((n) => n.props?.children === "Off")
      .props.onClick();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].output_tokens, 2048);
    assert.equal(writes[0].ollama_think, "off");
  } finally {
    hooks.cleanup();
  }
});
