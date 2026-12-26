import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";

const source = await readFile(
  new URL("../../react/src/features/settings/SettingsDialog.tsx", import.meta.url),
  "utf8",
);
// Execute the actual operation coordinator with synchronous state adapters.
// This models two events before React has committed the busy-state render.
const coordinator = source.slice(
  source.indexOf("  const run = async"),
  source.indexOf("  const savePreferences ="),
);
const compiled = (
  await transformWithOxc(
    `export function setup() {
const state = {busy: false, status: ''};
const busy = false;
const operationRunning = {current: false};
const actionScope = {current: {id: 7001, tab: "asr", revision: 0}};
const transferView = {current: {open: true, revision: 0}};
const setBusy = value => state.busy = value;
const setStatus = value => state.status = value;
const errorMessage = error => error.message;
${coordinator}
return {run, state, view: transferView.current};
}`,
    "settings-operations.ts",
  )
).code;
const { setup } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

test("Settings prevents duplicate mutations before the busy render", async () => {
  const api = setup();
  let finish;
  let calls = 0;
  const operation = () => {
    calls++;
    return new Promise((resolve) => (finish = resolve));
  };
  const first = api.run(operation);
  await api.run(async () => {
    calls++;
  });
  assert.equal(calls, 1);
  assert.equal(api.state.busy, true);
  finish();
  await first;
  assert.equal(api.state.busy, false);
  await api.run(async () => {
    calls++;
  });
  assert.equal(calls, 2);
});

test("Settings releases mutation lock after errors", async () => {
  const api = setup();
  await api.run(async () => {
    throw new Error("Synthetic failure");
  });
  assert.equal(api.state.status, "Synthetic failure");
  assert.equal(api.state.busy, false);
  let retried = false;
  await api.run(async () => {
    retried = true;
  });
  assert.equal(retried, true);
  assert.equal(api.state.status, "Готово.");
});

test("Settings completion does not report success in a reopened dialog", async () => {
  const api = setup();
  let finish;
  const pending = api.run(() => new Promise((resolve) => (finish = resolve)));
  api.view.revision++;
  api.state.status = "New dialog";
  finish();
  await pending;
  assert.equal(api.state.status, "New dialog");
  assert.equal(api.state.busy, false);
});
