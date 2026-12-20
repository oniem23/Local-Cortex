import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const jsx = data("export const jsx=(type,props)=>({type,props});export const jsxs=jsx;");
const css = data(
  'export default {root:"root",ghost:"ghost",primary:"primary",danger:"danger",regular:"regular",compact:"compact",icon:"icon",fullWidth:"fullWidth"};',
);
const source = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/Button.tsx", import.meta.url), "utf8"),
    "Button.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const { Button } = await import(
  data(
    source
      .replace(/from "react\/jsx-runtime"/g, `from ${JSON.stringify(jsx)}`)
      .replace('from "./Button.module.css"', `from ${JSON.stringify(css)}`),
  )
);
test("Button defaults to a non-submitting native action without legacy classes", () => {
  const node = Button({ children: "Action" });
  assert.equal(node.type, "button");
  assert.equal(node.props.type, "button");
  assert.equal(node.props.className.trim(), "root ghost regular");
});
test("Button preserves explicit submit, disabled, accessible props and handlers", () => {
  let count = 0;
  const node = Button({
    type: "submit",
    variant: "danger",
    size: "compact",
    fullWidth: true,
    disabled: true,
    "aria-label": "Synthetic action",
    onClick: () => count++,
    className: "consumer",
  });
  assert.equal(node.props.type, "submit");
  assert.equal(node.props.disabled, true);
  assert.equal(node.props["aria-label"], "Synthetic action");
  assert.equal(node.props.className, "root danger compact fullWidth consumer");
  node.props.onClick();
  assert.equal(count, 1);
});

test("Button forwards the native ref and form identity for icon actions", () => {
  const ref = { current: null };
  const node = Button({
    ref,
    name: "synthetic-action",
    value: "confirm",
    form: "synthetic-form",
    size: "icon",
    "aria-pressed": true,
  });
  assert.equal(node.props.ref, ref);
  assert.equal(node.props.name, "synthetic-action");
  assert.equal(node.props.value, "confirm");
  assert.equal(node.props.form, "synthetic-form");
  assert.equal(node.props.type, "button");
  assert.equal(node.props["data-control"], "button");
  assert.equal(node.props["aria-pressed"], true);
  assert.equal(node.props.className.trim(), "root ghost icon");
});
