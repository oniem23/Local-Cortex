import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
const source = stripTypeScriptTypes(
  await readFile(new URL("../../react/src/features/chat/searchWait.ts", import.meta.url), "utf8"),
);
const { createSearchWait } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);

test("React old search completion cannot close the next wait dialog", async () => {
  let visible = false;
  const wait = createSearchWait((value) => (visible = value));
  const old = wait.begin();
  const oldDecision = wait.ask(old);
  const next = wait.begin();
  assert.equal(await oldDecision, false);
  const decision = wait.ask(next);
  wait.resolve(true, old);
  assert.equal(visible, true);
  wait.resolve(true, next);
  assert.equal(await decision, true);
  assert.equal(visible, false);
});
test("React stale wait cannot reopen a dialog after profile/new-chat change", async () => {
  let visible = false;
  const wait = createSearchWait((value) => (visible = value));
  const old = wait.begin();
  wait.begin();
  assert.equal(await wait.ask(old), false);
  assert.equal(visible, false);
  assert.equal(wait.isCurrent(old), false);
});
test("React repeated asks share one decision and explicit close cancels it", async () => {
  const wait = createSearchWait(() => {});
  const token = wait.begin();
  const replaced = wait.ask(token);
  const current = wait.ask(token);
  assert.equal(replaced, current);
  wait.resolve(false);
  assert.equal(await replaced, false);
  assert.equal(await current, false);
});
