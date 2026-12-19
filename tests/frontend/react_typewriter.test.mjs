import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
const source = stripTypeScriptTypes(
  await readFile(new URL("../../react/src/features/chat/typewriter.ts", import.meta.url), "utf8"),
);
const { createTypewriter } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);

test("React typewriter preserves Unicode while draining appended chunks", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const values = [];
  const queue = createTypewriter((value) => values.push(value));
  queue.update("A🌍", true);
  t.mock.timers.tick(28);
  assert.equal(values.at(-1), "A");
  queue.update("A🌍Б", true);
  t.mock.timers.tick(28);
  assert.equal(values.at(-1), "A🌍");
  queue.update("A🌍Б!", false);
  for (let i = 0; i < 5; i++) t.mock.timers.tick(28);
  assert.equal(values.at(-1), "A🌍Б!");
  queue.dispose();
});
test("React typewriter cancels timers and flushes interrupted output", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const values = [];
  const queue = createTypewriter((value) => values.push(value));
  queue.update("synthetic partial answer", true);
  queue.update("synthetic partial answer", false, true);
  assert.equal(values.at(-1), "synthetic partial answer");
  const count = values.length;
  t.mock.timers.tick(1000);
  assert.equal(values.length, count);
  queue.update("synthetic partial answer continued", true);
  queue.dispose();
  t.mock.timers.tick(1000);
  assert.equal(values.length, count);
});
test("React persisted and replaced output appears immediately", () => {
  const values = [];
  const queue = createTypewriter((value) => values.push(value), "old snapshot");
  queue.update("authoritative replacement", false);
  assert.equal(values.at(-1), "authoritative replacement");
  queue.dispose();
});
