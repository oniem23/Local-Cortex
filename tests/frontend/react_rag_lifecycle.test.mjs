import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixturesUrl =
  moduleUrl(`export default new Proxy({}, {get:(_,key)=>key});export const Button="button";let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);
export const Switch="input";export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment='fragment';
export const FilePicker=()=>null;export const RagGeneration=()=>null;export const RagAuditPanel=()=>null;
export const ragError=code=>code;export const errorMessage=e=>e.message;
export const delay=(_ms,signal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));`);
const uploadUrl = moduleUrl(
  stripTypeScriptTypes(
    await readFile(new URL("../../react/src/features/tools/ragUpload.ts", import.meta.url), "utf8"),
  ),
);
let code = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/features/tools/RagTool.tsx", import.meta.url), "utf8"),
    "RagTool.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    'from "../../shared/richText"',
    `from ${JSON.stringify(new URL("../../frontend/js/markdown.mjs", import.meta.url).href)}`,
  )
  .replace('from "./ragUpload"', `from ${JSON.stringify(uploadUrl)}`)
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixturesUrl)}`);
const { RagTool } = await import(moduleUrl(code));
const { setRequest } = await import(fixturesUrl);
const render = (props = { profileId: 7001, sessionId: "synthetic-chat" }) => {
  hooks.begin();
  const tree = RagTool(props);
  hooks.flush();
  return tree;
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const findButton = (tree, label) =>
  nodes(tree).find((n) => n.type === "button" && n.props.children === label);
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

test("React RAG ignores old-profile status even when mock request ignores abort", async () => {
  hooks.reset();
  const older = deferred();
  setRequest((url) =>
    url.includes("profile_id=7001")
      ? older.promise
      : Promise.resolve(url.startsWith("/rag/status") ? { source_dir: "Synthetic Beta" } : {}),
  );
  render();
  render({ profileId: 7002, sessionId: "synthetic-beta" });
  await setImmediate();
  older.resolve({ source_dir: "Synthetic Alpha" });
  await setImmediate();
  const tree = render({ profileId: 7002, sessionId: "synthetic-beta" });
  assert.equal(nodes(tree).find((n) => n.type === "code").props.children, "Synthetic Beta");
  hooks.cleanup();
});

test("React RAG pauses local reindex observation and refresh resumes without server cancel", async () => {
  hooks.reset();
  const calls = [];
  setRequest(async (url) => {
    calls.push(url);
    return url.startsWith("/rag/status")
      ? {
          embedding_generation: {
            status: "reindex_required",
            operation: { task_id: "synthetic-index", status: "running" },
          },
        }
      : url.startsWith("/rag/reindex/")
        ? { task_id: "synthetic-index", status: "running" }
        : {};
  });
  render();
  await setImmediate();
  let tree = render();
  await setImmediate();
  assert.ok(calls.some((url) => url.startsWith("/rag/reindex/")));
  findButton(tree, "Прекратить ожидание").props.onClick();
  tree = render();
  await setImmediate();
  const count = calls.filter((url) => url.startsWith("/rag/reindex/")).length;
  assert.equal(findButton(tree, "Прекратить ожидание"), undefined);
  assert.ok(!calls.some((url) => url.includes("/cancel")));
  findButton(tree, "Обновить статус").props.onClick();
  await setImmediate();
  render();
  await setImmediate();
  assert.ok(calls.filter((url) => url.startsWith("/rag/reindex/")).length > count);
  hooks.cleanup();
});

test("React RAG stopped search cannot overwrite results after a new operation", async () => {
  hooks.reset();
  const pending = deferred();
  setRequest((url) =>
    url === "/rag/search"
      ? pending.promise
      : Promise.resolve(url.startsWith("/rag/status") ? { source_dir: "Synthetic" } : {}),
  );
  render();
  await setImmediate();
  let tree = render();
  const form = nodes(tree).find((n) => n.type === "form");
  form.props.onSubmit({ preventDefault() {} });
  tree = render();
  findButton(tree, "Прекратить ожидание").props.onClick();
  tree = render();
  findButton(tree, "Обновить статус").props.onClick();
  await setImmediate();
  pending.resolve({ results: [{ text: "Stale synthetic result" }] });
  await setImmediate();
  tree = render();
  assert.ok(!nodes(tree).some((n) => n.props?.children === "Stale synthetic result"));
  hooks.cleanup();
});

test("React stopped reindex ignores a late poll result even if HTTP mock ignores abort", async () => {
  hooks.reset();
  const pending = deferred();
  setRequest((url) =>
    url.startsWith("/rag/status")
      ? Promise.resolve({
          embedding_generation: {
            status: "reindex_required",
            operation: { task_id: "synthetic-index", status: "running" },
          },
        })
      : url.startsWith("/rag/reindex/")
        ? pending.promise
        : Promise.resolve({}),
  );
  render();
  await setImmediate();
  let tree = render();
  findButton(tree, "Прекратить ожидание").props.onClick();
  render();
  pending.resolve({ task_id: "synthetic-index", status: "completed" });
  await setImmediate();
  tree = render();
  assert.ok(!nodes(tree).some((node) => node.props?.children === "Переиндексация завершена."));
  assert.ok(
    nodes(tree).some(
      (node) =>
        typeof node.props?.children === "string" &&
        node.props.children.startsWith("Ожидание остановлено."),
    ),
  );
  hooks.cleanup();
});
