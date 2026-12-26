import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import { setImmediate } from "node:timers/promises";

const dataModule = (source) =>
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const hooksUrl = dataModule(`let values = [], cursor = 0;
export const reset = () => { values = []; cursor = 0; };
export const begin = () => { cursor = 0; };
export function useState(initial) { const i = cursor++; if (!(i in values)) values[i] = typeof initial === "function" ? initial() : initial; return [values[i], next => { values[i] = typeof next === "function" ? next(values[i]) : next; }]; }
export function useRef(initial) { const i = cursor++; return values[i] ||= {current: initial}; }
export const useEffect = () => {};
export const useCallback = fn => fn;`);
const fixturesUrl = dataModule(`let handler;
export const setRequest = value => { handler = value; };
export const request = (...args) => handler(...args);
export const scopeQuery = (p, s) => new URLSearchParams({profile_id: String(p), ...(s ? {session_id:s}: {})}).toString();
export const errorMessage = error => error.message;
export class ApiError extends Error {constructor(status){super(String(status));this.status=status;}}
export const logDiagnostic = () => {};
export const readStored = () => "synthetic-model";
export const writeStored = () => {};
export const storageKeys = {};
export const buildSelectableChatModels = (_catalog, _excluded, installed) => installed;
export const taskUrl = task => "/chat/tasks/" + task.id + "/cancel";
let watcher;
export const setWatcher = value => { watcher = value; };
export const watchTask = (...args) => watcher(...args);
export const defaultWatcher = (task, signal) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));`);
let source = stripTypeScriptTypes(
  await readFile(new URL("../../react/src/features/chat/useChat.ts", import.meta.url), "utf8"),
);
source = source
  .replace(/from "react"/g, `from ${JSON.stringify(hooksUrl)}`)
  .replace(
    /from "(?:\.\.\/\.\.\/shared\/(?:api|diagnostics|storage|chatModelCatalog)|\.\/taskClient|\.\.\/\.\.\/\.\.\/\.\.\/frontend\/js\/chat_model_catalog\.mjs)"/g,
    `from ${JSON.stringify(fixturesUrl)}`,
  );
const { useChat } = await import(dataModule(source));
const hooks = await import(hooksUrl);
const { ApiError, setRequest, setWatcher, defaultWatcher } = await import(fixturesUrl);
function render() {
  hooks.begin();
  return useChat();
}
function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function setup(handler) {
  hooks.reset();
  setRequest(handler);
  setWatcher(defaultWatcher);
  let chat = render();
  chat.setProfileId(1);
  chat.setSessionId("a");
  return render();
}

test("React new chat resets locally without creating an empty backend session", async () => {
  const calls = [];
  let chat = setup((url) => {
    calls.push(url);
    return Promise.resolve({});
  });
  chat.setTranscript({ id: "old" });
  chat = render();
  await chat.createSession();
  chat = render();
  assert.equal(chat.sessionId, null);
  assert.equal(chat.transcript, null);
  assert.deepEqual(chat.messages, []);
  assert.deepEqual(calls, []);
});

test("React deletion cannot replace a newly selected session", async () => {
  const pending = deferred();
  let chat = setup((_url, options) =>
    options?.method === "DELETE"
      ? pending.promise
      : Promise.resolve({ sessions: [{ id: "old-fallback" }] }),
  );
  const deletion = chat.deleteSession("a");
  chat.setSessionId("b");
  chat = render();
  pending.resolve({});
  await deletion;
  assert.equal(render().sessionId, "b");
});

test("React context deletion cannot clear a new context", async () => {
  const pending = deferred();
  let chat = setup(() => pending.promise);
  chat.setTranscript({ id: "old" });
  chat = render();
  const removal = chat.clearTranscript();
  chat.setTranscript({ id: "new" });
  chat = render();
  pending.resolve({});
  await removal;
  assert.equal(render().transcript.id, "new");
});

test("React late cancel cannot clear a newer task's busy state", async () => {
  const cancellation = deferred();
  const firstWatch = deferred();
  const secondWatch = deferred();
  let taskNumber = 0;
  let chat = setup((url, options) => {
    if (url === "/chat/tasks" && options?.method === "POST")
      return Promise.resolve({
        id: String(++taskNumber),
        state: "generating",
        profile_id: 1,
        session_id: "a",
      });
    if (url.endsWith("/cancel")) return cancellation.promise;
    return Promise.resolve({ messages: [], attachments: [], transcripts: [], sessions: [] });
  });
  setWatcher(() => (taskNumber === 1 ? firstWatch.promise : secondWatch.promise));
  const firstSend = chat.send("first");
  await setImmediate();
  const cancel = render().cancel();
  firstWatch.resolve({ state: "completed" });
  await firstSend;
  chat = render();
  assert.equal(chat.busy, false);
  const secondSend = chat.send("second");
  await setImmediate();
  assert.equal(render().busy, true);
  cancellation.resolve({});
  await cancel;
  assert.equal(render().busy, true);
  secondWatch.resolve({ state: "completed" });
  await secondSend;
  assert.equal(render().busy, false);
});

test("React late first task acceptance cannot reopen the abandoned draft", async () => {
  const acceptance = deferred();
  let chat = setup((url) =>
    url === "/chat/tasks" ? acceptance.promise : Promise.resolve({ sessions: [] }),
  );
  chat.setSessionId(null);
  chat = render();
  const sending = chat.send("first draft");
  await render().createSession();
  acceptance.resolve({
    id: "abandoned-task",
    state: "generating",
    profile_id: 1,
    session_id: "abandoned-session",
  });
  await sending;
  chat = render();
  assert.equal(chat.sessionId, null);
  assert.equal(chat.busy, false);
  assert.deepEqual(chat.messages, []);
});

test("React an older list refresh cannot resurrect a deleted chat", async () => {
  const older = deferred(),
    newer = deferred();
  let count = 0;
  let chat = setup((url, options) => {
    if (options?.method) return Promise.resolve({});
    if (url.startsWith("/sessions?")) return ++count === 1 ? older.promise : newer.promise;
    return Promise.resolve({});
  });
  const rename = chat.renameSession("a", "Renamed synthetic");
  await setImmediate();
  const removal = chat.deleteSession("a");
  await setImmediate();
  newer.resolve({ sessions: [{ id: "remaining", title: "Synthetic remaining" }] });
  await removal;
  chat = render();
  assert.equal(chat.sessionId, "remaining");
  older.resolve({ sessions: [{ id: "a", title: "Stale synthetic" }] });
  await rename;
  chat = render();
  assert.deepEqual(
    chat.sessions.map((s) => s.id),
    ["remaining"],
  );
});

test("React older profile refresh cannot replace a newer snapshot", async () => {
  const older = deferred(),
    newer = deferred();
  let count = 0;
  const chat = setup(() => (++count === 1 ? older.promise : newer.promise));
  const first = chat.refreshProfiles(),
    second = chat.refreshProfiles();
  newer.resolve({ profiles: [{ id: 2, name: "Synthetic new" }] });
  await second;
  older.resolve({ profiles: [{ id: 1, name: "Synthetic stale" }] });
  await first;
  assert.deepEqual(
    render().profiles.map((p) => p.id),
    [2],
  );
});

test("React older model refresh cannot replace a newer inventory", async () => {
  const older = deferred(),
    newer = deferred();
  let count = 0;
  const chat = setup(() => (++count === 1 ? older.promise : newer.promise));
  const first = chat.refreshModels(),
    second = chat.refreshModels();
  newer.resolve({ installed: [{ name: "synthetic-new-model" }] });
  await second;
  older.resolve({ installed: [{ name: "synthetic-stale-model" }] });
  await first;
  assert.deepEqual(
    render().models.map((m) => m.name),
    ["synthetic-new-model"],
  );
  assert.equal(render().model, "synthetic-new-model");
});

test("React Stop before knowledge-search acceptance removes the optimistic query", async () => {
  const acceptance = deferred();
  const calls = [];
  let chat = setup((url, options) => {
    calls.push({ url, options });
    if (url === "/chat/knowledge-search/tasks") return acceptance.promise;
    return Promise.resolve({ sessions: [] });
  });
  chat.setSessionId(null);
  chat = render();
  const searching = chat.send("Synthetic search", [], true);
  assert.equal(render().messages.length, 1);
  await render().cancel();
  assert.deepEqual(render().messages, []);
  acceptance.resolve({ task_id: "synthetic-search", state: "running" });
  await searching;
  assert.ok(
    calls.some((call) =>
      call.url.startsWith("/chat/knowledge-search/tasks/synthetic-search/cancel?"),
    ),
  );
  assert.deepEqual(render().messages, []);
  assert.equal(render().busy, false);
});

test("React server-cancelled search in an empty draft leaves no persisted-looking query", async () => {
  let chat = setup((url) =>
    Promise.resolve(
      url === "/chat/knowledge-search/tasks"
        ? { task_id: "synthetic-search", state: "cancelled" }
        : { sessions: [] },
    ),
  );
  chat.setSessionId(null);
  chat = render();
  await chat.send("Synthetic cancelled search", [], true);
  assert.deepEqual(render().messages, []);
  assert.equal(render().sessionId, null);
});

test("React keeps the last valid chat model list when Ollama reports an inventory error", async () => {
  let unavailable = false;
  let chat = setup(() =>
    Promise.resolve(
      unavailable
        ? { installed: [], error: "model_runtime_unavailable" }
        : { installed: [{ name: "synthetic-model" }] },
    ),
  );
  await chat.refreshModels();
  chat = render();
  assert.equal(chat.model, "synthetic-model");
  unavailable = true;
  await assert.rejects(chat.refreshModels(), /Ollama/);
  chat = render();
  assert.equal(chat.model, "synthetic-model");
  assert.equal(chat.models.length, 1);
});

test("React clears a removed model when the confirmed installed inventory is empty", async () => {
  let installed = [{ name: "synthetic-model" }];
  let chat = setup(() => Promise.resolve({ installed }));
  await chat.refreshModels();
  installed = [];
  await render().refreshModels();
  chat = render();
  assert.equal(chat.model, "");
  assert.deepEqual(chat.models, []);
});

test("React same-tick submissions create only one server task", async () => {
  const acceptance = deferred();
  let posts = 0;
  const chat = setup((url) => {
    if (url === "/chat/tasks") {
      posts++;
      return acceptance.promise;
    }
    return Promise.resolve({ messages: [], attachments: [], transcripts: [], sessions: [] });
  });
  setWatcher(async (task) => ({ ...task, state: "completed" }));
  const first = chat.send("Synthetic first");
  const second = chat.send("Synthetic duplicate");
  assert.equal(posts, 1);
  acceptance.resolve({ id: "single", session_id: "a", profile_id: 1, state: "completed" });
  await Promise.all([first, second]);
});

test("React Stop before chat acceptance cancels the later accepted task in its original scope", async () => {
  const acceptance = deferred();
  const calls = [];
  let chat = setup((url, options) => {
    calls.push({ url, options });
    if (url === "/chat/tasks") return acceptance.promise;
    return Promise.resolve({ sessions: [] });
  });
  chat.setSessionId(null);
  chat = render();
  const sending = chat.send("Synthetic early stop");
  await render().cancel();
  assert.equal(render().busy, false);
  acceptance.resolve({
    id: "stopped-task",
    profile_id: 1,
    session_id: "stopped-session",
    state: "generating",
  });
  await sending;
  assert.ok(
    calls.some(
      (call) => call.url.includes("stopped-task/cancel") && call.options?.method === "POST",
    ),
  );
  assert.equal(render().sessionId, null);
  assert.deepEqual(render().messages, []);
});

test("React cancellation owns final history reload after aborting the send watcher", async () => {
  const history = deferred();
  let cancelling = false;
  const chat = setup((url, options) => {
    if (url === "/chat/tasks" && options?.method === "POST")
      return Promise.resolve({
        id: "synthetic-cancel-reload",
        state: "generating",
        profile_id: 1,
        session_id: "a",
      });
    if (url.endsWith("/cancel")) {
      cancelling = true;
      return Promise.resolve({ state: "cancelled" });
    }
    if (url.startsWith("/sessions/a/messages?") && cancelling) return history.promise;
    return Promise.resolve({ messages: [], attachments: [], transcripts: [], sessions: [] });
  });
  const sending = chat.send("Synthetic cancellation reload");
  await setImmediate();
  const cancellation = render().cancel();
  await sending;
  assert.equal(render().busy, true);
  history.resolve({
    messages: [
      {
        id: "synthetic-final",
        role: "assistant",
        content: "Synthetic partial result",
        status: "cancelled",
      },
    ],
  });
  await cancellation;
  assert.equal(render().busy, false);
  assert.equal(render().messages[0].id, "synthetic-final");
  assert.equal(render().messages[0].status, "cancelled");
});

test("React accepted task survives a transient initial history fetch failure", async () => {
  let reads = 0,
    watched = 0;
  const chat = setup((url, options) => {
    if (url === "/chat/tasks" && options?.method === "POST")
      return Promise.resolve({
        id: "synthetic-recover",
        state: "generating",
        profile_id: 1,
        session_id: "a",
      });
    if (url.startsWith("/sessions/a/messages?")) {
      if (++reads === 1) return Promise.reject(new TypeError("Synthetic network outage"));
      return Promise.resolve({
        messages: [
          {
            id: "recovered",
            role: "assistant",
            content: "Synthetic recovered answer",
            status: "completed",
          },
        ],
      });
    }
    return Promise.resolve({ sessions: [], attachments: [], transcripts: [] });
  });
  setWatcher(async () => {
    watched++;
    return { state: "completed" };
  });
  await chat.send("Synthetic recovery");
  assert.equal(watched, 1);
  assert.equal(reads, 2);
  assert.equal(render().messages[0].id, "recovered");
  assert.equal(render().busy, false);
});

test("React accepted task does not hide authorization or missing-history errors", async () => {
  for (const status of [403, 404]) {
    let watched = false;
    const chat = setup((url, options) => {
      if (url === "/chat/tasks" && options?.method === "POST")
        return Promise.resolve({
          id: "synthetic-denied",
          state: "generating",
          profile_id: 1,
          session_id: "a",
        });
      if (url.startsWith("/sessions/a/messages?")) return Promise.reject(new ApiError(status));
      return Promise.resolve({ sessions: [], attachments: [], transcripts: [] });
    });
    setWatcher(async () => {
      watched = true;
      return { state: "completed" };
    });
    await assert.rejects(chat.send("Synthetic denied history"), new RegExp(String(status)));
    assert.equal(watched, false);
    assert.equal(render().busy, false);
  }
});
