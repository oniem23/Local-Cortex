import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";

// Only the application boundary is synthetic: the controller and wait-token state
// machine execute their production implementations. No models or HTTP are used.
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const compile = async (path) =>
  (await transformWithOxc(await readFile(new URL(path, import.meta.url), "utf8"), path)).code;
const searchModule = data(await compile("../../react/src/features/chat/searchWait.ts"));
const key = Symbol.for("local-cortex.synthetic-controller-test");
const fixture = data(`
export {useState,useRef,useEffect} from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)};
const current=()=>globalThis[Symbol.for("local-cortex.synthetic-controller-test")];
export const useChat=()=>current().chat;
export const useToasts=()=>current().toasts;
export const useAttachments=()=>current().images;
export const request=(...args)=>current().request(...args);
export const errorMessage=e=>e.message;
export const scopeQuery=(profile,session)=>new URLSearchParams({profile_id:profile,...(session?{session_id:session}:{})}).toString();
export const storageKeys={theme:"theme"};
export const readStored=(key,fallback)=>current().storage.get(key)??fallback;
export const writeStored=(key,value)=>current().storage.set(key,value);
export const classifyDrop=()=>({kind:"unsupported"});
`);
const actionsModule = data(await compile("../../react/src/applicationActions.ts"));
const source = (await compile("../../react/src/useAppController.ts")).replace(
  /from ["']([^"']+)["']/g,
  (_statement, specifier) =>
    `from ${JSON.stringify(
      specifier === "./applicationActions"
        ? actionsModule
        : specifier === "./features/chat/searchWait"
          ? searchModule
          : fixture,
    )}`,
);
const { useAppController } = await import(data(source));
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
function setup() {
  hooks.reset();
  const calls = { sends: [], errors: [], clears: [], created: 0 };
  const chat = {
    profiles: [{ id: 7001, preferences: {} }],
    profileId: 7001,
    sessions: [{ id: "synthetic-session", title: "Synthetic chat" }],
    sessionId: "synthetic-session",
    models: [{ name: "synthetic-model" }],
    model: "synthetic-model",
    messages: [],
    attachments: [],
    busy: false,
    healthy: true,
    transcript: null,
    setError: (error) => calls.errors.push(error),
    createSession: async () => {
      calls.created++;
    },
    send: async (...args) => {
      calls.sends.push(args);
    },
    cancel: async () => {},
    setTranscript: (next) => {
      chat.transcript = typeof next === "function" ? next(chat.transcript) : next;
    },
  };
  globalThis[key] = {
    chat,
    storage: new Map(),
    request: async () => ({}),
    toasts: { items: [], notify: () => {}, dismiss: () => {} },
    images: {
      items: [],
      readyIds: [],
      uploading: false,
      clear: (...args) => calls.clears.push(args),
    },
  };
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  globalThis.window = { addEventListener() {}, removeEventListener() {}, prompt: () => null };
  globalThis.document = {
    body: { classList: { toggle() {}, remove() {} } },
    getElementById: () => null,
  };
  const render = () => {
    hooks.begin();
    return useAppController();
  };
  render();
  hooks.flush();
  return { chat, calls, render, controller: render() };
}

test("Controller new chat clears draft, images and pending search before creating a session", async () => {
  const { calls, render, controller } = setup();
  controller.workspace.composer.onKnowledgeSearchChange(true);
  controller.workspace.composer.onDraftChange("synthetic search");
  render().workspace.composer.onSend();
  await settle();
  const decision = calls.sends[0][4].askContinue();
  assert.equal(render().overlays.searchConfirmation.open, true);
  render().workspace.composer.onDraftChange("unsent synthetic draft");
  render().workspace.sidebar.onNewChat();
  await settle();
  assert.equal(await decision, false);
  assert.equal(render().workspace.composer.draft, "");
  assert.equal(render().overlays.searchConfirmation.open, false);
  assert.deepEqual(calls.clears.at(-1), [true]);
  assert.equal(calls.created, 1);
});

test("Controller reports rejected asynchronous actions through chat errors", async () => {
  const { chat, calls, render } = setup();
  chat.createSession = async () => {
    throw new Error("Synthetic create failure");
  };
  // Render again so callbacks see the current action.
  const { workspace } = render();
  workspace.sidebar.onNewChat();
  await settle();
  assert.deepEqual(calls.errors, ["Synthetic create failure"]);
});

test("Controller retries preceding user text and retains the current draft on acceptance", async () => {
  const { chat, calls, render, controller } = setup();
  const assistant = { id: 103, role: "assistant", content: "synthetic response" };
  chat.messages = [
    { id: 101, role: "user", content: "older synthetic question" },
    { id: 102, role: "user", content: "latest synthetic question" },
    assistant,
    { id: 104, role: "user", content: "later synthetic question" },
  ];
  controller.workspace.composer.onDraftChange("keep synthetic draft");
  render().workspace.messages.onRetry(assistant);
  await settle();
  assert.equal(calls.sends[0][0], "latest synthetic question");
  calls.sends[0][3]();
  assert.equal(render().workspace.composer.draft, "keep synthetic draft");
});

test("Controller restores cancelled search only while its wait token is current", async () => {
  const { chat, render, controller } = setup();
  controller.workspace.composer.onKnowledgeSearchChange(true);
  controller.workspace.composer.onDraftChange("synthetic search");
  render().workspace.composer.onSend();
  await settle();
  render().workspace.composer.onDraftChange("");
  render().workspace.composer.onCancel();
  await settle();
  assert.equal(render().workspace.composer.draft, "synthetic search");
  const cancellation = deferred();
  chat.cancel = () => cancellation.promise;
  render().workspace.composer.onCancel();
  render().workspace.sidebar.onNewChat();
  render().workspace.composer.onDraftChange("new synthetic draft");
  cancellation.resolve();
  await settle();
  assert.equal(render().workspace.composer.draft, "new synthetic draft");
});

test("Controller tool acceptance closes only the originating opening", async () => {
  const { calls, render, controller } = setup();
  controller.workspace.composer.onToolOpen("asr");
  render().overlays.tools.onSendText("synthetic transcript");
  await settle();
  assert.equal(render().overlays.tools.activeTool, "asr");
  calls.sends[0][3]();
  assert.equal(render().overlays.tools.activeTool, null);
  render().workspace.composer.onToolOpen("asr");
  render().overlays.tools.onSendText("synthetic delayed transcript");
  await settle();
  render().overlays.tools.onClose();
  render().workspace.composer.onToolOpen("asr");
  calls.sends[1][3]();
  assert.equal(render().overlays.tools.activeTool, "asr");
  render().overlays.tools.onSendText("another synthetic delayed transcript");
  await settle();
  render().workspace.composer.onToolOpen("tts");
  calls.sends[2][3]();
  assert.equal(render().overlays.tools.activeTool, "tts");
});

test("Controller context deletion clears only the matching transcript source", () => {
  const { chat, render } = setup();
  chat.transcript = { id: 8001, text: "Synthetic transcript" };
  render().overlays.tools.onContextDeleted("transcript:8002");
  assert.equal(chat.transcript.id, 8001);
  render().overlays.tools.onContextDeleted("context:8001");
  assert.equal(chat.transcript.id, 8001);
  render().overlays.tools.onContextDeleted("transcript:8001");
  assert.equal(chat.transcript, null);
});

test("Controller ignores obsolete search stream cancellation after a newer search begins", async () => {
  const { calls, render, controller } = setup();
  controller.workspace.composer.onKnowledgeSearchChange(true);
  controller.workspace.composer.onDraftChange("first synthetic query");
  render().workspace.composer.onSend();
  await settle();
  controller.workspace.composer.onDraftChange("second synthetic query");
  render().workspace.composer.onSend();
  await settle();
  render().workspace.composer.onDraftChange("");
  calls.sends[0][4].onCancelled();
  assert.equal(render().workspace.composer.draft, "");
  calls.sends[1][4].onCancelled();
  assert.equal(render().workspace.composer.draft, "second synthetic query");
});

test("Controller confirmation separates dismissal from deletion and scoped context clearing", async () => {
  const { chat, render } = setup();
  const deleted = [];
  let cleared = 0;
  chat.deleteSession = async (id) => deleted.push(id);
  chat.clearTranscript = async () => cleared++;
  render().workspace.sidebar.onDelete("synthetic-delete");
  assert.equal(render().overlays.confirmation.open, true);
  assert.deepEqual(deleted, []);
  render().overlays.confirmation.onClose();
  assert.equal(render().overlays.confirmation.open, false);
  render().workspace.sidebar.onDelete("synthetic-delete");
  render().overlays.confirmation.onConfirm();
  await settle();
  assert.deepEqual(deleted, ["synthetic-delete"]);
  assert.equal(render().overlays.confirmation.open, false);
  render().workspace.header.onClearContext();
  render().overlays.confirmation.onConfirm();
  await settle();
  assert.equal(cleared, 1);
});
