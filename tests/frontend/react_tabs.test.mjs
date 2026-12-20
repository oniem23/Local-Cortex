import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const runtime = data("export const jsx=(type,props)=>({type,props});export const jsxs=jsx;");
const react = data('export const useId=()=>"synthetic-id";');
const css = data('export default {root:"root",tab:"tab"};');
const source = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/Tabs.tsx", import.meta.url), "utf8"),
    "Tabs.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const { Tabs } = await import(
  data(
    source
      .replace('from "react"', `from ${JSON.stringify(react)}`)
      .replace('from "./Tabs.module.css"', `from ${JSON.stringify(css)}`)
      .replace('from "react/jsx-runtime"', `from ${JSON.stringify(runtime)}`),
  )
);
const items = [
  { id: "one", label: "One", panelId: "panel-one" },
  { id: "disabled", label: "Disabled", disabled: true },
  { id: "two", label: "Two", panelId: "panel-two" },
];
test("Tabs expose selected state, stable panel links and one keyboard entry", () => {
  let selected;
  const tree = Tabs({
    items,
    value: "one",
    onChange: (v) => (selected = v),
    label: "Synthetic tabs",
    idPrefix: "settings",
  });
  assert.equal(tree.props.role, "tablist");
  assert.equal(tree.props["aria-label"], "Synthetic tabs");
  const buttons = tree.props.children;
  assert.deepEqual(
    buttons.map((b) => b.props.tabIndex),
    [0, -1, -1],
  );
  assert.equal(buttons[0].props.id, "settings-one");
  assert.equal(buttons[0].props["aria-controls"], "panel-one");
  assert.equal(buttons[1].props.disabled, true);
  assert.equal(buttons[2].props.type, "button");
  buttons[2].props.onClick();
  assert.equal(selected, "two");
});
test("Tabs keyboard wraps, skips disabled and scrolls only its own strip", () => {
  const actions = [];
  const buttons = [0, 1].map((index) => ({
    offsetWidth: 40,
    getBoundingClientRect: () => ({ left: index * 100 - parent.scrollLeft }),
    focus: (options) => actions.push(["focus", index, options]),
    click: () => actions.push(["click", index]),
  }));
  const parent = {
    querySelectorAll: (selector) => {
      assert.equal(selector, '[role="tab"]:not(:disabled)');
      return buttons;
    },
    getBoundingClientRect: () => ({ left: 0 }),
    scrollLeft: 0,
    clientWidth: 90,
  };
  const tree = Tabs({ items, value: "one", onChange: () => {}, label: "Synthetic" });
  for (const [key, target, next] of [
    ["ArrowLeft", 0, 1],
    ["ArrowRight", 1, 0],
    ["End", 0, 1],
    ["Home", 1, 0],
  ]) {
    let prevented = false;
    tree.props.onKeyDown({
      key,
      target: buttons[target],
      currentTarget: parent,
      preventDefault: () => (prevented = true),
    });
    assert.equal(prevented, true);
    assert.deepEqual(actions.at(-2), ["focus", next, { preventScroll: true }]);
    assert.deepEqual(actions.at(-1), ["click", next]);
  }
  assert.equal(parent.scrollLeft, 0);
  const count = actions.length;
  tree.props.onKeyDown({ key: "Tab" });
  assert.equal(actions.length, count);
});

test("Tabs remain keyboard reachable when the selected item disappears or is disabled", () => {
  for (const value of ["missing", "disabled"]) {
    const tree = Tabs({ items, value, label: "Synthetic", onChange: () => {} });
    assert.deepEqual(
      tree.props.children.map((item) => item.props.tabIndex),
      [0, -1, -1],
    );
  }
  const empty = Tabs({ items: [], value: "missing", label: "Synthetic", onChange: () => {} });
  let prevented = false;
  empty.props.onKeyDown({
    key: "Home",
    currentTarget: { querySelectorAll: () => [] },
    preventDefault: () => (prevented = true),
  });
  assert.equal(prevented, false);
});
