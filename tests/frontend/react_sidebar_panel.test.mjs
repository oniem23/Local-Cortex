import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const jsx = data(
  'export default new Proxy({}, {get:(_,key)=>key});export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment="fragment";',
);
const source = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/SidebarPanel.tsx", import.meta.url), "utf8"),
    "SidebarPanel.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const { SidebarPanel } = await import(
  data(
    source
      .replace(/from "[^"\n]+\.module\.css"/g, `from ${JSON.stringify(jsx)}`)
      .replace(/from "react\/jsx-runtime"/g, `from ${JSON.stringify(jsx)}`),
  )
);
const nodes = (n) =>
  !n || typeof n !== "object" ? [] : [n, ...[n.props?.children].flat(Infinity).flatMap(nodes)];
test("Tool sidebar places search before actions and exposes an edge toggle", () => {
  let toggles = 0;
  const tree = SidebarPanel({
    id: "synthetic-panel",
    title: "History",
    collapsed: false,
    onToggle: () => toggles++,
    search: "Synthetic search",
    actions: "Synthetic actions",
    children: "Synthetic list",
  });
  const all = nodes(tree);
  const content = all.find((n) => n.props?.className === "panel-sidebar__content");
  assert.deepEqual(
    content.props.children.slice(1).map((n) => n.props?.className),
    ["panel-sidebar__search", "panel-sidebar__actions", "panel-sidebar__list"],
  );
  const handle = all.find((n) => n.type === "button");
  assert.equal(handle.props["aria-controls"], "synthetic-panel");
  assert.equal(handle.props["aria-expanded"], true);
  handle.props.onClick();
  assert.equal(toggles, 1);
});
test("Collapsed tool content is hidden and inert while the handle remains reachable", () => {
  const all = nodes(
    SidebarPanel({
      id: "synthetic-panel",
      title: "History",
      collapsed: true,
      onToggle() {},
      children: "Synthetic list",
    }),
  );
  const content = all.find((n) => n.props?.className === "panel-sidebar__content");
  assert.equal(content.props.hidden, true);
  assert.equal(content.props.inert, true);
  const handle = all.find((n) => n.type === "button");
  assert.equal(handle.props["aria-expanded"], false);
  assert.equal(handle.props.disabled, undefined);
});
test("Main sidebar keeps its handle outside the inert aside", () => {
  const tree = SidebarPanel({
    id: "sidebar",
    title: "sidebar",
    variant: "main",
    collapsed: true,
    inert: true,
    onToggle() {},
    children: "Synthetic main content",
  });
  const children = tree.props.children;
  assert.equal(children[0].type, "aside");
  assert.equal(children[0].props.inert, true);
  assert.equal(children[1].type, "button");
  assert.equal(children[1].props.className, "sidebar-toggle-pill");
});
