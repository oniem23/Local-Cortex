import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const fixtures = moduleUrl(
  `import {Tabs,TabPanel,renderTab} from "${new URL("../helpers/react_tabs_fixture.mjs", import.meta.url).href}";export {Tabs,TabPanel};export default new Proxy({}, {get:(_,key)=>key});let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);export const scopeQuery=(p,s)=>'profile_id='+p+'&session_id='+s;export const jsx=renderTab;export const jsxs=jsx;export const Fragment="fragment";export const Select="synthetic-select";export const Button="button";export const errorMessage=e=>e.message;`,
);
let code = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/AnalyticsSettings.tsx", import.meta.url),
      "utf8",
    ),
    "AnalyticsSettings.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
code = code
  .replace(
    /from "react"/g,
    `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
  )
  .replace(/from "(?:react\/jsx-runtime|\.\.?\/[^\"]+)"/g, `from ${JSON.stringify(fixtures)}`);
const { AnalyticsSettings } = await import(moduleUrl(code));
const { setRequest } = await import(fixtures);
const render = () => {
  hooks.begin();
  const tree = AnalyticsSettings({ profiles: [{ id: 7001, name: "Alpha" }] });
  hooks.flush();
  return tree;
};
const nodes = (node) =>
  !node || typeof node !== "object"
    ? []
    : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
const text = (node) =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : !node || typeof node !== "object"
      ? ""
      : [node.props?.children].flat(Infinity).map(text).join(" ");
const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
test("React analytics keeps the selected profile totals when the previous filter responds late", async () => {
  hooks.reset();
  const old = deferred(),
    fresh = deferred();
  setRequest((url) => (url.includes("profile_id=7001") ? fresh.promise : old.promise));
  try {
    const tree = render();
    nodes(tree)
      .find((n) => n.type === "synthetic-select")
      .props.onChange({ target: { value: "7001" } });
    render();
    fresh.resolve({ totals: { requests: 222 } });
    await setImmediate();
    assert.match(text(render()), /222/);
    old.resolve({ totals: { requests: 999 } });
    await setImmediate();
    assert.match(text(render()), /222/);
    assert.doesNotMatch(text(render()), /999/);
  } finally {
    hooks.cleanup();
  }
});

test("React analytics clears old totals immediately when filter changes", async () => {
  hooks.reset();
  const next = deferred();
  setRequest((url) =>
    url.includes("profile_id=7001") ? next.promise : Promise.resolve({ totals: { requests: 777 } }),
  );
  try {
    render();
    await setImmediate();
    const tree = render();
    assert.match(text(tree), /777/);
    nodes(tree)
      .find((n) => n.type === "synthetic-select")
      .props.onChange({ target: { value: "7001" } });
    render();
    assert.doesNotMatch(text(render()), /777/);
    next.resolve({ totals: { requests: 222 } });
    await setImmediate();
    assert.match(text(render()), /222/);
  } finally {
    hooks.cleanup();
  }
});

test("React analytics switches a single report and offers all sections for the selected period", async () => {
  hooks.reset();
  const calls = [];
  setRequest(async (url) => {
    calls.push(url);
    return {
      by_model: [{ model: "Synthetic Model", requests: 1, total_tokens: 20 }],
      by_tool: [{ tool: "Synthetic Tool", requests: 2, total_tokens: 30 }],
      by_date: [],
      by_profile: [],
    };
  });
  const choose = (tree, label) =>
    nodes(tree)
      .find((n) => n.type === "button" && n.props.role === "tab" && text(n).includes(label))
      .props.onClick();
  try {
    render();
    await setImmediate();
    let tree = render();
    assert.match(text(tree), /За весь период/);
    assert.equal(calls[0].includes("date_from"), false);
    assert.equal(nodes(tree).filter((n) => n.type === "table").length, 1);
    choose(tree, "Инструменты");
    tree = render();
    assert.match(text(tree), /Synthetic Tool/);
    assert.doesNotMatch(text(tree), /Synthetic Model/);
    choose(tree, "Все разделы");
    tree = render();
    assert.equal(nodes(tree).filter((n) => n.props?.className === "analytics-breakdown").length, 4);
    assert.match(text(tree), /Synthetic Tool/);
    assert.match(text(tree), /Synthetic Model/);
    nodes(tree)
      .filter((n) => n.type === "input")[0]
      .props.onChange({ target: { value: "2026-12-01" } });
    tree = render();
    assert.match(text(tree), /С 01.12.2026 \(UTC\)/);
    assert.ok(calls.at(-1).includes("date_from=2026-12-01"));
  } finally {
    hooks.cleanup();
  }
});

test("React analytics reset clears profile and both dates and requests all-time totals", async () => {
  hooks.reset();
  const calls = [];
  setRequest(async (url) => {
    calls.push(url);
    return { totals: { requests: 3 } };
  });
  const reset = (tree) =>
    nodes(tree).find((n) => n.type === "button" && n.props.children === "Сбросить фильтры");
  try {
    let tree = render();
    assert.equal(reset(tree).props.disabled, true);
    nodes(tree)
      .find((n) => n.type === "synthetic-select")
      .props.onChange({ target: { value: "7001" } });
    const dates = nodes(tree).filter((n) => n.type === "input" && n.props.type === "date");
    dates[0].props.onChange({ target: { value: "2026-12-01" } });
    dates[1].props.onChange({ target: { value: "2026-12-02" } });
    tree = render();
    assert.equal(reset(tree).props.disabled, false);
    assert.match(calls.at(-1), /profile_id=7001.*date_from=2026-12-01.*date_to=2026-12-02/);
    reset(tree).props.onClick();
    tree = render();
    assert.equal(nodes(tree).find((n) => n.type === "synthetic-select").props.value, "");
    assert.ok(
      nodes(tree)
        .filter((n) => n.type === "input" && n.props.type === "date")
        .every((n) => n.props.value === ""),
    );
    assert.equal(calls.at(-1), "/analytics/usage?");
    assert.equal(reset(tree).props.disabled, true);
    assert.match(text(tree), /За весь период/);
    await setImmediate();
  } finally {
    hooks.cleanup();
  }
});
