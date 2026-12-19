import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixtures = moduleUrl(
  `let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);export const scopeQuery=(p,s)=>'profile_id='+p+'&session_id='+s;export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment="fragment";export const Select="synthetic-select";export const ConfirmDialog="confirm";const stored=new Map();export const readStored=k=>stored.get(k);export const writeStored=(k,v)=>stored.set(k,v);export const errorMessage=e=>e.message;`,
);
let code = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/tools/EmbeddingSetupOffer.tsx", import.meta.url),
      "utf8",
    ),
    "EmbeddingSetupOffer.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixtures)}`);
const { EmbeddingSetupOffer } = await import(moduleUrl(code));
const { setRequest } = await import(fixtures);
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
const render = (props) => {
  hooks.begin();
  const tree = EmbeddingSetupOffer(props);
  hooks.flush();
  return tree;
};
test("React semantic setup ignores bootstrap response after leaving profile", async () => {
  hooks.reset();
  const pending = deferred();
  let opened = 0;
  setRequest(() => pending.promise);
  const props = { profileId: 7001, enabled: true, onOpen: () => opened++, onError: () => {} };
  render(props);
  hooks.cleanup();
  pending.resolve({ active: false, installed: true, model: "synthetic-embed" });
  await setImmediate();
  assert.equal(render({ ...props, enabled: false }).props.open, false);
  assert.equal(opened, 0);
  hooks.cleanup();
});
test("React semantic setup installs only after approval and remembers offer", async () => {
  hooks.reset();
  const calls = [];
  let opened = 0;
  setRequest((url, options) => {
    calls.push({ url, options });
    return Promise.resolve({ active: false, installed: false, model: "synthetic-embed" });
  });
  const props = { profileId: 7002, enabled: true, onOpen: () => opened++, onError: () => {} };
  render(props);
  await setImmediate();
  const tree = render(props);
  assert.equal(tree.props.open, true);
  assert.equal(calls.length, 1);
  tree.props.onConfirm();
  await setImmediate();
  assert.equal(opened, 1);
  assert.equal(calls[1].options.method, "POST");
  assert.match(calls[1].url, /install\?profile_id=7002/);
  hooks.cleanup();
  hooks.reset();
  render(props);
  await setImmediate();
  assert.equal(render(props).props.open, false);
  hooks.cleanup();
});
