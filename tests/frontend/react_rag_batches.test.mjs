import assert from "node:assert/strict";
import test from "node:test";
import { splitRagUpload, uploadRagBatches } from "../../react/src/features/tools/ragUpload.ts";
const files = (count, size = 1) =>
  Array.from({ length: count }, (_, index) => ({ name: `synthetic-${index}.txt`, size }));
test("RAG upload bounds batches by both file count and bytes", () => {
  assert.deepEqual(
    splitRagUpload(files(25)).map((batch) => batch.length),
    [12, 12, 1],
  );
  assert.deepEqual(
    splitRagUpload(files(3, 12 * 1024 * 1024)).map((batch) => batch.length),
    [1, 1, 1],
  );
});
test("RAG upload retains partial per-file errors while continuing later batches", async () => {
  const progress = [];
  let calls = 0;
  const result = await uploadRagBatches(
    files(13),
    async (batch) =>
      ++calls === 1
        ? {
            saved: batch.slice(0, 11),
            errors: [{ file: batch[11].name, code: "synthetic_rejected" }],
          }
        : { saved: batch },
    (state) => progress.push(state.processed),
  );
  assert.equal(result.saved.length, 12);
  assert.equal(result.errors.length, 1);
  assert.equal(result.processed, 13);
  assert.equal(result.notProcessed, 0);
  assert.deepEqual(progress, [12, 13]);
});
test("RAG transport failure stops later batches without losing accepted results", async () => {
  let calls = 0;
  const result = await uploadRagBatches(
    files(25),
    async (batch) => {
      if (++calls === 2) throw new Error("Synthetic transport failure");
      return { saved: batch };
    },
    () => {},
  );
  assert.equal(calls, 2);
  assert.equal(result.saved.length, 12);
  assert.equal(result.processed, 12);
  assert.equal(result.notProcessed, 13);
  assert.equal(result.errors[0].code, "rag_upload_request_failed");
});
test("RAG empty selection never starts an upload", async () => {
  let calls = 0;
  const result = await uploadRagBatches(
    [],
    async () => {
      calls++;
      return {};
    },
    () => {},
  );
  assert.equal(calls, 0);
  assert.equal(result.total, 0);
  assert.equal(result.notProcessed, 0);
});
