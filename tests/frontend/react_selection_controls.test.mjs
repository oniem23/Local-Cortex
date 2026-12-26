import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const jsx = data("export const jsx=(type,props)=>({type,props});export const jsxs=jsx;");

async function load(name) {
  const css = data('export default {root:"root",control:"control"};');
  const source = (
    await transformWithOxc(
      await readFile(new URL(`../../react/src/components/${name}.tsx`, import.meta.url), "utf8"),
      `${name}.tsx`,
      { jsx: { runtime: "automatic" } },
    )
  ).code;
  return (
    await import(
      data(
        source
          .replace(/from "react\/jsx-runtime"/g, `from ${JSON.stringify(jsx)}`)
          .replace(`from "./${name}.module.css"`, `from ${JSON.stringify(css)}`),
      )
    )
  )[name];
}
const Switch = await load("Switch"),
  Checkbox = await load("Checkbox");
test("Switch preserves native boolean semantics and label association", () => {
  let next;
  const ref = { current: null };
  const node = Switch({
    id: "preference",
    checked: true,
    disabled: true,
    ref,
    "aria-describedby": "help",
    onChange: (event) => (next = event.target.checked),
  });
  assert.equal(node.type, "input");
  assert.equal(node.props.type, "checkbox");
  assert.equal(node.props.role, "switch");
  assert.equal(node.props.checked, true);
  assert.equal(node.props.disabled, true);
  assert.equal(node.props.ref, ref);
  assert.equal(node.props.id, "preference");
  assert.equal(node.props["aria-describedby"], "help");
  node.props.onChange({ target: { checked: false } });
  assert.equal(next, false);
});
test("Checkbox preserves selection ref for indeterminate select-all and wraps its label", () => {
  const ref = (element) => {
    element.indeterminate = true;
  };
  const node = Checkbox({ label: "Select synthetic items", checked: false, ref });
  assert.equal(node.type, "label");
  const [input, label] = node.props.children;
  assert.equal(input.props.role, undefined);
  assert.equal(input.props.type, "checkbox");
  assert.equal(input.props.checked, false);
  const element = { indeterminate: false };
  input.props.ref(element);
  assert.equal(element.indeterminate, true);
  assert.equal(label.props.children, "Select synthetic items");
});
