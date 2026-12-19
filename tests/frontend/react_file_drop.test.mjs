import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
const source = stripTypeScriptTypes(
  await readFile(new URL("../../react/src/features/chat/fileDrop.ts", import.meta.url), "utf8"),
);
const { classifyDrop } = await import(
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`
);
const data = (files, items = []) => ({ files, items });
const image = { name: "synthetic.png", type: "image/png" };
test("React drop accepts a batch of images", () =>
  assert.equal(classifyDrop(data([image, image])).kind, "images"));
test("React drop rejects mixed files and multiple media", () => {
  const media = { name: "synthetic.wav", type: "audio/wav" };
  assert.equal(classifyDrop(data([image, media])).kind, "multiple");
  assert.equal(classifyDrop(data([media, media])).kind, "multiple");
});
test("React drop routes media extensions without MIME to ASR", () => {
  for (const ext of ["aac", "oga", "opus", "aiff", "m4v", "avi", "mpeg", "mts", "m2ts"])
    assert.equal(classifyDrop(data([{ name: `synthetic.${ext}`, type: "" }])).kind, "media", ext);
});
test("React drop rejects directories and unsupported payloads", () => {
  assert.equal(
    classifyDrop(data([image], [{ webkitGetAsEntry: () => ({ isDirectory: true }) }])).kind,
    "unsupported",
  );
  assert.equal(classifyDrop(data([])).kind, "unsupported");
  assert.equal(
    classifyDrop(data([{ name: "synthetic.txt", type: "text/plain" }])).kind,
    "unsupported",
  );
});

test("React drop does not interpret a filename without a dot as an extension", () => {
  assert.equal(classifyDrop(data([{ name: "mp3", type: "" }])).kind, "unsupported");
});
