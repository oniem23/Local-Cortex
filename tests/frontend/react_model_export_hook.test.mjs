import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixture = data(
  'export const observations=[];export const requests=[];let fail=false;export const setFail=value=>fail=value;export const errorMessage=e=>e.message;export const request=async(path,options)=>{requests.push({path,options});if(fail)throw new Error("Synthetic cancel failure");};export const watchModelExport=(id,callbacks)=>{const entry={id,callbacks,stopped:false};observations.push(entry);return ()=>entry.stopped=true;};',
);
const source = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/useModelExportTask.ts", import.meta.url),
      "utf8",
    ),
    "task.ts",
  )
).code;
const { useModelExportTask } = await import(
  data(
    source
      .replace(
        'from "react"',
        `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
      )
      .replace(
        /from "(?:\.\.\/\.\.\/shared\/api|\.\/modelTransfer)"/g,
        `from ${JSON.stringify(fixture)}`,
      ),
  )
);
const { observations, requests, setFail } = await import(fixture);
test("Export hook closes observation without cancel; failed cancel resumes observation", async () => {
  hooks.reset();
  const render = (open) => {
    hooks.begin();
    const api = useModelExportTask(open, () => {});
    hooks.flush();
    return api;
  };
  let api = render(true);
  api.setTransferId("synthetic-export");
  api = render(true);
  assert.equal(observations.length, 1);
  api = render(false);
  assert.equal(observations[0].stopped, true);
  assert.equal(requests.length, 0);
  assert.equal(api.transferId, "synthetic-export");
  api = render(true);
  assert.equal(observations.length, 2);
  setFail(true);
  await assert.rejects(api.cancelExport(), /Synthetic cancel failure/);
  assert.equal(observations[1].stopped, true);
  api = render(true);
  assert.equal(observations.length, 3);
  assert.equal(api.transferId, "synthetic-export");
  setFail(false);
  await api.cancelExport();
  api = render(true);
  assert.equal(api.transferId, null);
  assert.equal(requests.at(-1).path, "/model-transfer/tasks/synthetic-export/cancel");
  hooks.cleanup();
});
