import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixture = moduleUrl(
  `export {useRef,useState,useEffect as useLayoutEffect} from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)};export const useId=()=>"synthetic-select";export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const createPortal=node=>node;`,
);
let code = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/Select.tsx", import.meta.url), "utf8"),
    "Select.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code.replace(
  /from "(?:react|react-dom|react\/jsx-runtime)"/g,
  `from ${JSON.stringify(fixture)}`,
);
code = code.replace(
  /from "\.\.\/shared\/popupPosition"/g,
  `from ${JSON.stringify(new URL("../../react/src/shared/popupPosition.ts", import.meta.url).href)}`,
);
code = code.replace(
  'from "./Select.module.css"',
  `from ${JSON.stringify(moduleUrl("export default new Proxy({}, {get:(_,key)=>key});"))}`,
);
const { Select } = await import(moduleUrl(code));
const nodes = (n) =>
  !n || typeof n !== "object" ? [] : [n, ...[n.props?.children].flat(Infinity).flatMap(nodes)];
function scenario(disabled = false) {
  hooks.reset();
  const saved = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLOptGroupElement: globalThis.HTMLOptGroupElement,
  };
  globalThis.window = {
    innerWidth: 1000,
    innerHeight: 800,
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.document = { body: {}, addEventListener() {}, removeEventListener() {} };
  globalThis.HTMLOptGroupElement = class {};
  const select = {
    value: "missing",
    options: [
      { value: "a", textContent: "Alpha", dataset: {} },
      { value: "b", textContent: "Beta", dataset: {}, disabled: true },
      { value: "c", textContent: "Gamma", dataset: {} },
    ],
    closest: () => null,
    matches: () => disabled,
  };
  const trigger = {
    getBoundingClientRect: () => ({ left: 10, top: 50, bottom: 80, width: 200 }),
    contains: () => false,
    focus() {},
  };
  let value;
  let nativeChange;
  select.dispatchEvent = (event) => {
    assert.equal(event.type, "change");
    assert.equal(event.bubbles, true);
    nativeChange({ target: select, currentTarget: select });
    return true;
  };
  function render() {
    hooks.begin();
    const tree = Select({ value: "missing", onChange: (e) => (value = e.target.value) });
    for (const n of nodes(tree)) {
      if (n.type === "select") {
        n.props.ref.current = select;
        nativeChange = n.props.onChange;
      }
      if (n.type === "button" && n.props["aria-haspopup"]) n.props.ref.current = trigger;
    }
    hooks.flush();
    return tree;
  }
  render();
  return {
    render,
    selected: () => value,
    cleanup() {
      hooks.cleanup();
      Object.assign(globalThis, saved);
    },
  };
}
const key = (tree, key, extra = {}) =>
  tree.props.onKeyDown({ key, preventDefault() {}, stopPropagation() {}, ...extra });
test("React select ArrowUp from an unset value selects last enabled option", () => {
  const s = scenario();
  try {
    key(s.render(), "ArrowUp");
    let tree = s.render();
    assert.equal(nodes(tree).find((n) => n.props["aria-haspopup"]).props["aria-expanded"], true);
    key(tree, "Enter");
    assert.equal(s.selected(), "c");
  } finally {
    s.cleanup();
  }
});
test("React select ArrowDown skips disabled options and Escape closes only dropdown", () => {
  const s = scenario();
  try {
    key(s.render(), "ArrowDown");
    key(s.render(), "ArrowDown");
    key(s.render(), "Enter");
    assert.equal(s.selected(), "c");
    key(s.render(), "ArrowDown");
    let stopped = false;
    s.render().props.onKeyDown({
      key: "Escape",
      preventDefault() {},
      stopPropagation() {
        stopped = true;
      },
    });
    assert.equal(stopped, true);
    assert.equal(
      nodes(s.render()).find((n) => n.props["aria-haspopup"]).props["aria-expanded"],
      false,
    );
  } finally {
    s.cleanup();
  }
});
test("React select inside disabled fieldset ignores keyboard opening", () => {
  const s = scenario(true);
  try {
    key(s.render(), "ArrowDown");
    assert.equal(
      nodes(s.render()).find((n) => n.props["aria-haspopup"]).props["aria-expanded"],
      false,
    );
    assert.equal(s.selected(), undefined);
  } finally {
    s.cleanup();
  }
});

test("React select uses a typed prefix and keeps Ctrl/Cmd shortcuts from opening a list", () => {
  const s = scenario();
  try {
    key(s.render(), "a", { ctrlKey: true });
    assert.equal(
      nodes(s.render()).find((n) => n.props["aria-haspopup"]).props["aria-expanded"],
      false,
    );
    key(s.render(), "g");
    key(s.render(), "a");
    key(s.render(), "Enter");
    assert.equal(s.selected(), "c");
  } finally {
    s.cleanup();
  }
});

test("React select Tab closes the popup without consuming focus navigation", () => {
  const s = scenario();
  try {
    key(s.render(), "ArrowDown");
    let prevented = false;
    key(s.render(), "Tab", {
      preventDefault() {
        prevented = true;
      },
    });
    assert.equal(prevented, false);
    assert.equal(
      nodes(s.render()).find((n) => n.props["aria-haspopup"]).props["aria-expanded"],
      false,
    );
  } finally {
    s.cleanup();
  }
});
