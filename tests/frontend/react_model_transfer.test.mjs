import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { setImmediate } from "node:timers/promises";
import test, { afterEach } from "node:test";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const apiUrl = moduleUrl(
  `let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);export class ApiError extends Error{constructor(status){super('Synthetic HTTP '+status);this.status=status;}}`,
);
const source = await readFile(
  new URL("../../react/src/features/settings/modelTransfer.ts", import.meta.url),
  "utf8",
);
const { watchModelExport } = await import(
  moduleUrl(stripTypeScriptTypes(source).replace('"../../shared/api"', JSON.stringify(apiUrl)))
);
const { ApiError, setRequest } = await import(apiUrl);
const originalSet = globalThis.setTimeout,
  originalClear = globalThis.clearTimeout;
let timers, stop;
function setup(handler) {
  timers = [];
  globalThis.setTimeout = (fn) => {
    timers.push(fn);
    return fn;
  };
  globalThis.clearTimeout = (fn) => {
    timers = timers.filter((value) => value !== fn);
  };
  setRequest(handler);
  const progress = [],
    done = [],
    errors = [];
  stop = watchModelExport("synthetic-export", {
    progress: (task) => progress.push(task),
    done: (task) => done.push(task),
    error: (error) => errors.push(error),
  });
  return { progress, done, errors };
}
afterEach(() => {
  stop?.();
  globalThis.setTimeout = originalSet;
  globalThis.clearTimeout = originalClear;
});
test("React model export retries temporary poll failures and downloads only completed task", async () => {
  let count = 0;
  const result = setup(async () => {
    if (++count === 1) throw new ApiError(503);
    return {
      task_id: "synthetic-export",
      status: count === 2 ? "running" : "completed",
      processed_files: 2,
      total_files: 2,
    };
  });
  await setImmediate();
  assert.equal(result.errors.length, 1);
  assert.equal(result.done.length, 0);
  timers.shift()();
  await setImmediate();
  assert.equal(result.progress[0].status, "running");
  timers.shift()();
  await setImmediate();
  assert.equal(result.done[0].status, "completed");
  assert.equal(timers.length, 0);
});
test("React model export stopped observation ignores late completion", async () => {
  let resolve, signal;
  const pending = new Promise((done) => {
    resolve = done;
  });
  const result = setup((_url, options) => {
    signal = options.signal;
    return pending;
  });
  stop();
  assert.equal(signal.aborted, true);
  resolve({ status: "completed" });
  await setImmediate();
  assert.equal(result.progress.length, 0);
  assert.equal(result.done.length, 0);
  assert.equal(timers.length, 0);
});
test("React model export permanent poll error leaves task recoverable without fake completion", async () => {
  const result = setup(async () => {
    throw new ApiError(404);
  });
  await setImmediate();
  assert.equal(result.errors.length, 1);
  assert.equal(result.done.length, 0);
  assert.equal(timers.length, 0);
});
test("React model export cancelled task terminates observation", async () => {
  const result = setup(async () => ({ status: "cancelled" }));
  await setImmediate();
  assert.equal(result.done[0].status, "cancelled");
  assert.equal(timers.length, 0);
});
