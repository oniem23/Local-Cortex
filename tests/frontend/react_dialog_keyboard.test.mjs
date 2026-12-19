import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import * as hooks from "../helpers/react_hook_harness.mjs";
const source = stripTypeScriptTypes(
  await readFile(new URL("../../react/src/shared/useDialogKeyboard.ts", import.meta.url), "utf8"),
  { mode: "strip" },
).replace(
  'from "react"',
  `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
);
const { useDialogKeyboard } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);
test("React modal keyboard respects top dialog, Tab boundary, consumed Escape and stable focus", () => {
  hooks.reset();
  const saved = globalThis.document;
  let focused = 0,
    closed = 0;
  const listeners = new Set();
  const first = {
    hidden: false,
    tabIndex: 0,
    getClientRects: () => [{}],
    focus() {
      globalThis.document.activeElement = first;
    },
  };
  const last = {
    ...first,
    focus() {
      globalThis.document.activeElement = last;
    },
  };
  const panel = {
    hidden: false,
    getClientRects: () => [{}],
    querySelectorAll: () => [first, last],
    focus() {
      focused++;
      globalThis.document.activeElement = panel;
    },
  };
  const nested = { hidden: false, getClientRects: () => [{}] };
  let dialogs = [panel];
  globalThis.document = {
    activeElement: null,
    querySelectorAll: () => dialogs,
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
  };
  const ref = { current: panel };
  const render = () => {
    hooks.begin();
    useDialogKeyboard(ref, true, () => closed++);
    hooks.flush();
  };
  const press = (key, extra = {}) => {
    const e = {
      key,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      ...extra,
    };
    for (const fn of listeners) fn(e);
    return e;
  };
  try {
    render();
    render();
    assert.equal(focused, 1);
    press("Tab");
    assert.equal(document.activeElement, first);
    document.activeElement = first;
    press("Tab", { shiftKey: true });
    assert.equal(document.activeElement, last);
    dialogs = [panel, nested];
    press("Escape");
    assert.equal(closed, 0);
    dialogs = [panel];
    press("Escape", { defaultPrevented: true });
    assert.equal(closed, 0);
    press("Escape");
    assert.equal(closed, 1);
  } finally {
    hooks.cleanup();
    globalThis.document = saved;
  }
});
