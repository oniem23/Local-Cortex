import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixture = data(
  `export {useState,useRef} from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)};export const useCallback=fn=>fn;let http;export const setHttp=fn=>http=fn;export const request=(...args)=>http(...args);export const errorMessage=e=>e.message;export const modelId=item=>item.name||item.id;`,
);
const source = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/useSettingsInventory.ts", import.meta.url),
      "utf8",
    ),
    "inventory.ts",
  )
).code;
const compiled = source
  .replace(
    /from "(?:react|\.\.\/\.\.\/shared\/api|\.\.\/model-library\/ModelLibrary)"/g,
    `from ${JSON.stringify(fixture)}`,
  )
  .replace(
    'from "./modelOperations"',
    `from ${JSON.stringify(new URL("../../react/src/features/settings/modelOperations.ts", import.meta.url).href)}`,
  );
const { useSettingsInventory } = await import(data(compiled));
const { setHttp } = await import(fixture);
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
test("Inventory hook keeps request revisions across renders and notifies the latest consumer", async () => {
  hooks.reset();
  const calls = [],
    old = [],
    current = [];
  const view = { current: { open: true, revision: 0 } };
  setHttp(() => {
    const task = deferred();
    calls.push(task);
    return task.promise;
  });
  const render = (callback) => {
    hooks.begin();
    return useSettingsInventory(view, callback);
  };
  let api = render((kind) => old.push(kind));
  const first = api.loadModels();
  api = render((kind) => current.push(kind));
  const second = api.loadModels();
  calls[1].resolve({ installed: [{ name: "synthetic-new", id: "new" }] });
  await second;
  calls[0].resolve({ installed: [{ name: "synthetic-old", id: "old" }] });
  await first;
  api = render((kind) => current.push(kind));
  assert.equal(api.inventory.installed[0].name, "synthetic-new");
  assert.deepEqual(old, []);
  assert.deepEqual(current, ["chat"]);
  const third = api.loadModels();
  calls[2].resolve({ installed: [{ name: "synthetic-new", id: "new" }] });
  await third;
  assert.deepEqual(current, ["chat"]);
  const fourth = api.loadModels();
  calls[3].resolve({ error: "synthetic failure" });
  await assert.rejects(fourth, /Ollama/);
  api = render(() => {});
  assert.equal(api.inventory.installed[0].name, "synthetic-new");
});
test("Inventory profile readiness retains the originating view until a fresh request finishes", async () => {
  hooks.reset();
  const tasks = [];
  const view = { current: { open: true, revision: 1 } };
  setHttp(() => {
    const task = deferred();
    tasks.push(task);
    return task.promise;
  });
  const render = () => {
    hooks.begin();
    return useSettingsInventory(view, () => {});
  };
  let api = render();
  const old = api.loadProfiles();
  view.current = { open: true, revision: 2 };
  tasks[0].resolve({ profiles: [{ id: 8001, name: "Synthetic profile" }] });
  await old;
  api = render();
  assert.equal(api.profilesView, 1);
  const fresh = api.loadProfiles();
  tasks[1].resolve({ profiles: [{ id: 8002, name: "Synthetic current profile" }] });
  await fresh;
  api = render();
  assert.equal(api.profilesView, 2);
  assert.equal(api.profiles[0].id, 8002);
});
