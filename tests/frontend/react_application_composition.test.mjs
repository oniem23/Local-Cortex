import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const leaves = [
  "Sidebar",
  "ToolDock",
  "ChatHeader",
  "ThinkingControl",
  "MessageList",
  "ChatComposer",
  "ChatUsage",
  "VoiceRecorder",
  "SettingsDialog",
  "ToolsWorkspace",
  "ConfirmDialog",
  "ToastStack",
  "EmbeddingSetupOffer",
  "ReasoningDialog",
];
const fixture = data(
  `export default new Proxy({}, {get:(_,key)=>key});export const jsx=(type,props,key)=>({type,props,key});export const jsxs=jsx;export const Fragment="fragment";${leaves.map((name) => `export const ${name}=${JSON.stringify(name)};`).join("")}`,
);
async function load(file) {
  const code = (
    await transformWithOxc(
      await readFile(new URL(`../../react/src/${file}.tsx`, import.meta.url), "utf8"),
      file + ".tsx",
      { jsx: { runtime: "automatic" } },
    )
  ).code;
  return (await import(data(code.replace(/from "[^"\n]+"/g, `from ${JSON.stringify(fixture)}`))))[
    file
  ];
}
const Workspace = await load("ApplicationWorkspace"),
  Overlays = await load("ApplicationOverlays");
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];

test("Workspace forwards scoped props and commands without running application actions", () => {
  let calls = 0;
  const action = () => calls++;
  const props = {
    scopeKey: "7001:synthetic-session",
    compact: true,
    sidebarOpen: true,
    dragging: false,
    sidebar: { onNewChat: action },
    dock: { onOpen: action },
    header: { onModelChange: action },
    thinking: { profileId: 7001 },
    messages: { onRetry: action },
    composer: { onSend: action },
    usage: { sessionId: "synthetic-session" },
    voiceRecorder: { onTextReady: action },
    onBackdropClick: action,
    onDragOver: action,
    onDragLeave: action,
    onDrop: action,
  };
  const all = nodes(Workspace(props)),
    find = (type) => all.find((node) => node.type === type);
  assert.equal(calls, 0);
  assert.equal(find("Sidebar").props.onNewChat, action);
  assert.equal(find("ChatHeader").props.onModelChange, action);
  assert.equal(find("ChatHeader").props.thinkingControl.props.profileId, 7001);
  assert.equal(find("MessageList").key, props.scopeKey);
  assert.equal(find("MessageList").props.onRetry, action);
  assert.equal(find("ChatComposer").props.onSend, action);
  assert.equal(find("ChatComposer").props.voiceRecorder.key, props.scopeKey);
  assert.equal(find("main").props.onDrop, action);
  assert.equal(find("ChatComposer").props.usage.props.sessionId, "synthetic-session");
});

test("Overlay composition retains scope keys and separate confirmation handlers", () => {
  let calls = 0;
  const close = () => calls++,
    confirm = () => (calls += 10),
    wait = () => (calls += 100);
  const props = {
    scopeKey: "7002:synthetic-session",
    settings: { onClose: close },
    tools: { onClose: close },
    confirmation: { onConfirm: confirm },
    searchConfirmation: { onConfirm: wait },
    toasts: { items: [] },
    embedding: { profileId: 7002, onOpen: close },
    reasoning: { text: "Synthetic reasoning", onClose: close },
  };
  const all = nodes(Overlays(props));
  assert.equal(calls, 0);
  assert.equal(all.find((n) => n.type === "ToolsWorkspace").key, props.scopeKey);
  assert.equal(all.find((n) => n.type === "EmbeddingSetupOffer").key, 7002);
  const confirmations = all.filter((n) => n.type === "ConfirmDialog");
  assert.equal(confirmations.length, 2);
  assert.equal(confirmations[0].props.onConfirm, confirm);
  assert.equal(confirmations[1].props.onConfirm, wait);
  assert.equal(all.find((n) => n.type === "ReasoningDialog").props.onClose, close);
  const hidden = nodes(Overlays({ ...props, embedding: null, reasoning: null }));
  assert(!hidden.some((n) => ["EmbeddingSetupOffer", "ReasoningDialog"].includes(n.type)));
});
