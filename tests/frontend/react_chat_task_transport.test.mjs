import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { stripTypeScriptTypes } from "node:module";

// Compile the actual React transport and API modules; no legacy controller is used.
const dataModule = (source) =>
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const compile = async (path) =>
  stripTypeScriptTypes(await readFile(new URL(path, import.meta.url), "utf8"), { mode: "strip" });
const api =
  dataModule(`export class ApiError extends Error { constructor(status) { super(String(status)); this.status = status; } }
let handler;
export const setRequest = (value) => { handler = value; };
export const request = (...args) => handler(...args);
export function scopeQuery(profile, session) { return new URLSearchParams({profile_id: String(profile), session_id: session}).toString(); }`);
const { ApiError, setRequest } = await import(api);
const transport = await compile("../../react/src/features/chat/taskClient.ts");
const { watchTask } = await import(
  dataModule(transport.replace('"../../shared/api"', JSON.stringify(api)))
);
const task = {
  id: "synthetic-task",
  profile_id: 7,
  session_id: "synthetic-session",
  state: "generating",
  timeout_seconds: 1,
};
const response = (state, status = 200) =>
  new Response(JSON.stringify({ ...task, state }), { status });

function setup(t, fetch) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1000 });
  setRequest(async (url, options) => {
    const result = await fetch(url, options);
    if (!result.ok) throw new ApiError(result.status);
    return result.json();
  });
  class Source extends EventTarget {
    static instances = [];
    closed = false;
    constructor(url) {
      super();
      this.url = url;
      Source.instances.push(this);
    }
    close() {
      this.closed = true;
    }
    emit(kind, payload) {
      this.dispatchEvent(new MessageEvent(kind, { data: JSON.stringify(payload) }));
    }
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, "EventSource");
  Object.defineProperty(globalThis, "EventSource", { value: Source, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "EventSource", previous);
    else delete globalThis.EventSource;
  });
  return { Source, controller: new AbortController() };
}

test("React transport retries network/503/429 failures and reaches completion", async (t) => {
  let calls = 0;
  const { controller, Source } = setup(t, async () => {
    calls++;
    if (calls === 1) throw new TypeError("synthetic disconnect");
    if (calls === 2) return response("generating", 503);
    if (calls === 3) return response("generating", 429);
    return response("completed");
  });
  const result = watchTask(task, controller.signal, () => {});
  for (let i = 0; i < 3; i++) {
    await setImmediate();
    t.mock.timers.tick(1200);
  }
  assert.equal((await result).state, "completed");
  assert.equal(calls, 4);
  assert.equal(Source.instances[0].closed, true);
});

test("React SSE reconnect keeps sequence filters and does not close on a network event", async (t) => {
  const { controller, Source } = setup(t, async () => response("generating"));
  const updates = [];
  const result = watchTask(task, controller.signal, (update) => updates.push(update));
  const source = Source.instances[0];
  source.emit("delta", { sequence: 1, text: "A" });
  source.emit("reasoning", { sequence: 1, text: "R" });
  source.dispatchEvent(new Event("error"));
  assert.equal(source.closed, false);
  source.emit("delta", { sequence: 1, text: "A" });
  source.emit("reasoning", { sequence: 1, text: "R" });
  source.emit("delta", { sequence: 2, text: "B" });
  source.emit("done", {});
  assert.equal((await result).state, "completed");
  assert.deepEqual(
    updates.map((item) => item.text ?? item.reasoning_delta),
    ["A", "R", "B"],
  );
  assert.equal(source.closed, true);
});

test("React abort during retry stops polls and closes SSE", async (t) => {
  let calls = 0;
  const { controller, Source } = setup(t, async () => {
    calls++;
    throw new TypeError("offline");
  });
  const result = watchTask(task, controller.signal, () => {});
  const rejected = assert.rejects(result, { name: "AbortError" });
  await setImmediate();
  controller.abort();
  await rejected;
  t.mock.timers.tick(10000);
  assert.equal(calls, 1);
  assert.equal(Source.instances[0].closed, true);
});

test("React deadline aborts a hung poll instead of waiting indefinitely", async (t) => {
  let pollSignal;
  const { controller, Source } = setup(t, (_url, options) => {
    pollSignal = options.signal;
    return new Promise((_resolve, reject) =>
      options.signal.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      ),
    );
  });
  const result = watchTask(task, controller.signal, () => {});
  const rejected = assert.rejects(result, /Истекло время/);
  t.mock.timers.tick(31000);
  await rejected;
  assert.equal(pollSignal.aborted, true);
  assert.equal(Source.instances[0].closed, true);
});

test("React missing task is terminal and does not retry", async (t) => {
  let calls = 0;
  const { controller } = setup(t, async () => {
    calls++;
    return response("failed", 404);
  });
  await assert.rejects(
    watchTask(task, controller.signal, () => {}),
    { status: 404 },
  );
  t.mock.timers.tick(10000);
  assert.equal(calls, 1);
});

test("React explicit abort cancels the in-flight poll", async (t) => {
  let pollSignal;
  const { controller, Source } = setup(t, (_url, options) => {
    pollSignal = options.signal;
    return new Promise((_resolve, reject) =>
      options.signal.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      ),
    );
  });
  const result = watchTask(task, controller.signal, () => {});
  const rejected = assert.rejects(result, { name: "AbortError" });
  controller.abort();
  await rejected;
  assert.equal(pollSignal.aborted, true);
  assert.equal(Source.instances[0].closed, true);
});

test("React application SSE errors remain terminal", async (t) => {
  const { controller, Source } = setup(t, async () => response("generating"));
  const result = watchTask(task, controller.signal, () => {});
  const rejected = assert.rejects(result, /synthetic failure/);
  Source.instances[0].emit("error", { message: "synthetic failure" });
  await rejected;
  assert.equal(Source.instances[0].closed, true);
});
