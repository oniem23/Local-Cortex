import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const jsx = data("export const jsx=(type,props)=>({type,props});export const jsxs=jsx;");
const source = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/WindowShell.tsx", import.meta.url), "utf8"),
    "WindowShell.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const { WindowShell } = await import(
  data(
    source
      .replace(
        'from "../shared/Typography.module.css"',
        `from ${JSON.stringify(data("export default new Proxy({}, {get:(_,key)=>key});"))}`,
      )
      .replace(
        'from "../features/settings/SettingsPanel.module.css"',
        `from ${JSON.stringify(data("export default new Proxy({}, {get:(_,key)=>key});"))}`,
      )
      .replace(
        'from "./WindowShell.module.css"',
        `from ${JSON.stringify(data('export default {fullscreen:"synthetic-fullscreen"};'))}`,
      )
      .replace(/from "react\/jsx-runtime"/g, `from ${JSON.stringify(jsx)}`)
      .replace('from "./Button"', `from ${JSON.stringify(data('export const Button="button";'))}`),
  )
);
const nodes = (n) =>
  !n || typeof n !== "object" ? [] : [n, ...[n.props?.children].flat(Infinity).flatMap(nodes)];
test("Application shell exposes only minimize and close and keeps their callbacks separate", () => {
  let minimized = 0,
    closed = 0;
  const tree = WindowShell({
    title: "Synthetic app",
    titleId: "synthetic-title",
    app: true,
    fullscreen: true,
    onMinimize: () => minimized++,
    onClose: () => closed++,
    children: "Synthetic content",
  });
  const all = nodes(tree),
    buttons = all.filter((n) => n.type === "button");
  assert.deepEqual(
    buttons.map((n) => n.props.children),
    ["Свернуть", "Закрыть"],
  );
  buttons[0].props.onClick();
  assert.equal(minimized, 1);
  assert.equal(closed, 0);
  buttons[1].props.onClick();
  assert.equal(closed, 1);
  const panel = all.find((n) => n.type === "section");
  assert.equal(panel.props["aria-labelledby"], "synthetic-title");
  assert.equal(panel.props.style, undefined);
  assert.ok(panel.props.className.includes("synthetic-fullscreen"));
});
test("Settings shell is modal with a close-only header and can remain hidden", () => {
  const tree = WindowShell({
    title: "Settings",
    titleId: "synthetic-title",
    open: false,
    onClose() {},
    children: "Synthetic tabs",
  });
  assert.equal(tree.props.hidden, true);
  const all = nodes(tree);
  assert.equal(all.filter((n) => n.type === "button").length, 1);
  assert.equal(all.find((n) => n.type === "section").props["aria-modal"], true);
});
