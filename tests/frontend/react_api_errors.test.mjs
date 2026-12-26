import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { transformWithOxc } from "vite";
import test from "node:test";
const source = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/shared/api.ts", import.meta.url), "utf8"),
    "api.ts",
  )
).code;
const { errorMessage } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);
test("React translates browser timeout errors without hiding API validation errors", () => {
  assert.match(
    errorMessage(new DOMException("signal timed out", "TimeoutError")),
    /Сервер не ответил вовремя/,
  );
  assert.doesNotMatch(
    errorMessage(new DOMException("signal timed out", "TimeoutError")),
    /signal timed out/,
  );
  assert.equal(
    errorMessage(new Error("Synthetic validation failure")),
    "Synthetic validation failure",
  );
});
