import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const api = data(
  "let http;export const setHttp=fn=>http=fn;export const request=(...args)=>http(...args);",
);
async function compile(file) {
  return (
    await transformWithOxc(
      await readFile(
        new URL(`../../react/src/features/settings/${file}.ts`, import.meta.url),
        "utf8",
      ),
      `${file}.ts`,
    )
  ).code;
}
const source = (await compile("settingsModelPersistence"))
  .replace('from "../../shared/api"', `from ${JSON.stringify(api)}`)
  .replace(
    'from "./settingsFields"',
    `from ${JSON.stringify(data(await compile("settingsFields")))}`,
  );
const { saveModelSettings, resetModelSettings, savePipelineSettings } = await import(data(source));
const { setHttp } = await import(api);
test("Model persistence targets selected profile/model and clears unsupported thinking", async () => {
  const calls = [];
  setHttp(async (path, options) => {
    calls.push({ path, ...options });
    return { overrides: { synthetic: true } };
  });
  const result = await saveModelSettings(
    8001,
    "synthetic-model",
    {
      temperatureInput: 0.4,
      maxTokensInput: "",
      ollamaThinkSelect: "on",
      ollamaKeepAliveInput: 4,
      ollamaKeepAliveUnitSelect: "m",
    },
    { synthetic: true },
    false,
  );
  assert.equal(calls[0].body.profile_id, 8001);
  assert.equal(calls[0].body.model_name, "synthetic-model");
  assert.equal(calls[0].body.temperature, 0.4);
  assert.equal(calls[0].body.output_tokens, null);
  assert.equal(calls[0].body.ollama_think, null);
  assert.equal(result.saved.overrides.synthetic, true);
  await resetModelSettings(8002, "synthetic-reset");
  assert.equal(calls[1].path, "/model_settings/reset_to_defaults");
  assert.deepEqual(calls[1].body, { profile_id: 8002, model_name: "synthetic-reset" });
});
test("Pipeline validates before HTTP and preserves explicit off mode", async () => {
  const calls = [];
  setHttp(async (path, options) => {
    calls.push({ path, ...options });
    return {};
  });
  const pipeline = {
    summary: { enabled: true, model: "synthetic-model", temperature: 0.2, max_tokens: 10 },
  };
  await savePipelineSettings(8001, "off", pipeline, [["summary", "Summary"]]);
  assert.equal(calls[0].body.model_name, "__asr_pipeline__");
  assert.equal(calls[0].body.ollama_think, "off");
  await assert.rejects(
    savePipelineSettings(8001, "auto", { summary: { ...pipeline.summary, max_tokens: 0 } }, [
      ["summary", "Summary"],
    ]),
    /Summary/,
  );
  assert.equal(calls.length, 1);
  setHttp(async () => {
    throw new Error("Synthetic persistence error");
  });
  await assert.rejects(resetModelSettings(8001, "synthetic-model"), /Synthetic persistence error/);
});
