import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { transformWithOxc } from "vite";

const require = createRequire(import.meta.url);
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const css = data("export default new Proxy({}, {get:(_,key)=>key});");
const helpers = data(
  "export const popupPosition=()=>({});export const popupViewport=()=>({});export const samePosition=()=>false;export const focusAdjacent=()=>{};export const menuItems=()=>[];export const moveMenuFocus=()=>{};",
);
const compile = async (path) =>
  (
    await transformWithOxc(await readFile(new URL(path, import.meta.url), "utf8"), path, {
      jsx: { runtime: "automatic" },
    })
  ).code;
const resolveReact = (code) =>
  code.replace(
    /from "(react(?:\/jsx-runtime)?|react-dom)"/g,
    (_, name) => `from ${JSON.stringify(pathToFileURL(require.resolve(name)).href)}`,
  );
const button = data(
  resolveReact(
    (await compile("../../react/src/components/Button.tsx")).replace(
      'from "./Button.module.css"',
      `from ${JSON.stringify(css)}`,
    ),
  ),
);
const source = resolveReact(await compile("../../react/src/features/chat/ChatComposer.tsx"))
  .replace('from "../../components/Button"', `from ${JSON.stringify(button)}`)
  .replace('from "./ChatComposer.module.css"', `from ${JSON.stringify(css)}`)
  .replace(
    /from "\.\.\/\.\.\/shared\/(?:popupPosition|menuKeyboard)"/g,
    `from ${JSON.stringify(helpers)}`,
  );
const { ChatComposer } = await import(data(source));
const props = {
  draft: "Synthetic draft",
  canSend: true,
  busy: false,
  attachments: [],
  knowledgeSearch: false,
  voiceRecorder: null,
  usage: null,
  onDraftChange() {},
  onSend() {},
  onCancel() {},
  onFiles() {},
  onRemoveAttachment() {},
  onToolOpen() {},
  onKnowledgeSearchChange() {},
};

test("Composer submit has a stable accessible name for send, search and cancel states", () => {
  for (const [state, label] of [
    [{}, "Отправить"],
    [{ knowledgeSearch: true }, "Найти"],
    [{ busy: true }, "Стоп"],
  ]) {
    const html = renderToStaticMarkup(createElement(ChatComposer, { ...props, ...state }));
    const submit = [...html.matchAll(/<button\b([^>]*)>/g)].filter((m) =>
      m[1].includes('type="submit"'),
    );
    assert.equal(submit.length, 1);
    assert.ok(submit[0][1].includes(`aria-label="${label}"`));
  }
});

test("Attachment removal renders through the real Button without submitting its surrounding form", () => {
  const html = renderToStaticMarkup(
    createElement(ChatComposer, {
      ...props,
      attachments: [
        {
          localId: "synthetic-image",
          name: "synthetic.png",
          preview: "blob:synthetic-image",
          status: "ready",
        },
      ],
    }),
  );
  const remove = [...html.matchAll(/<button\b([^>]*)>/g)].find((m) =>
    m[1].includes('aria-label="Удалить изображение synthetic.png"'),
  );
  assert.ok(remove);
  assert.ok(remove[1].includes('type="button"'));
  assert.ok(remove[1].includes('data-control="button"'));
});

const featureHelpers = data(`export default new Proxy({}, {get:(_,key)=>key});
export const Switch="input";export const FilePicker=()=>null;export const RagGeneration=()=>null;export const RagAuditPanel=()=>null;export const McpTechnicalDetails=()=>null;
export const request=async()=>({});export const privilegedRequest=request;export const errorMessage=()=>"";export const ragError=()=>"";export const formatRichMessage=()=>"";export const delay=async()=>{};export const uploadRagBatches=async()=>({});`);
for (const [file, name, label] of [
  ["../../react/src/features/tools/RagTool.tsx", "RagTool", "Найти"],
  ["../../react/src/features/settings/PluginSettings.tsx", "PluginSettings", "Добавить MCP"],
]) {
  test(`${name} keeps an explicit submit action when using the shared Button`, async () => {
    const compiled = resolveReact(await compile(file))
      .replace('from "../../components/Button"', `from ${JSON.stringify(button)}`)
      .replace(/from "\.\.?\/[^"\n]+"/g, `from ${JSON.stringify(featureHelpers)}`);
    const Component = (await import(data(compiled)))[name];
    const html = renderToStaticMarkup(
      createElement(Component, {
        profileId: 7001,
        sessionId: "synthetic-session",
        onTextReady() {},
        onSendText() {},
      }),
    );
    const form = html.match(/<form\b[^>]*>([\s\S]*?)<\/form>/)?.[1];
    assert.ok(form);
    const submit = [...form.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].filter((m) =>
      m[1].includes('type="submit"'),
    );
    assert.equal(submit.length, 1);
    assert.ok(submit[0][2].includes(label));
  });
}
