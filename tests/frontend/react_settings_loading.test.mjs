import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
import { SettingsDraft } from "../../react/src/features/settings/settingsDraft.ts";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const compile = async (file) =>
  (
    await transformWithOxc(
      await readFile(
        new URL(`../../react/src/features/settings/${file}.ts`, import.meta.url),
        "utf8",
      ),
      file + ".ts",
    )
  ).code;
const fields = data(await compile("settingsFields"));
const apiKey = Symbol.for("local-cortex.synthetic-settings-loading");
const api = data(
  `export const request=(...args)=>globalThis[Symbol.for("local-cortex.synthetic-settings-loading")](...args); export const errorMessage=e=>e.message;`,
);
const persistence = data(
  (await compile("settingsModelPersistence"))
    .replace('from "../../shared/api"', `from ${JSON.stringify(api)}`)
    .replace('from "./settingsFields"', `from ${JSON.stringify(fields)}`),
);
const values = data(
  (await compile("settingsFormValues")).replace(
    'from "./settingsFields"',
    `from ${JSON.stringify(fields)}`,
  ),
);
const { useSettingsModelDrafts } = await import(
  data(
    (await compile("useSettingsModelDrafts"))
      .replace(
        'from "react"',
        `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
      )
      .replace('from "../../shared/api"', `from ${JSON.stringify(api)}`)
      .replace('from "./settingsFields"', `from ${JSON.stringify(fields)}`)
      .replace('from "./settingsFormValues"', `from ${JSON.stringify(values)}`)
      .replace('from "./settingsModelPersistence"', `from ${JSON.stringify(persistence)}`),
  )
);
// Execute the actual hook, drafts, serializers and HTTP calls; React DOM is verified separately.
function setup() {
  hooks.reset();
  const pending = [],
    state = { values: {}, status: "" };
  globalThis[apiKey] = (url, options) =>
    new Promise((resolve, reject) => pending.push({ url, options, resolve, reject }));
  const options = {
    open: true,
    id: 7001,
    model: "synthetic-model",
    tab: "asr",
    modelDraft: new SettingsDraft(),
    pipelineDraft: new SettingsDraft(),
    modelScope: "",
    pipelineScope: "",
    patch: (values) => Object.assign(state.values, values),
    setStatus: (value) => (state.status = value),
  };
  let revision = 0;
  const render = () => {
    options.modelScope = `${revision}:${options.id}:${options.model}`;
    options.pipelineScope = `${revision}:${options.id}`;
    options.modelDraft.enter(options.modelScope);
    options.pipelineDraft.enter(options.pipelineScope);
    hooks.begin();
    const result = useSettingsModelDrafts(options);
    hooks.flush();
    return result;
  };
  render();
  return {
    pending,
    state,
    options,
    render,
    reopen: () => {
      options.open = false;
      render();
      revision++;
      options.open = true;
      return render();
    },
  };
}

test("Settings waits for successful model and pipeline responses before marking scope ready", async () => {
  const ctx = setup();
  assert.equal(ctx.render().loadedModelScope, "");
  assert.equal(ctx.render().loadedPipelineProfile, null);
  ctx.pending[0].resolve({ effective: { output_tokens: 2048 } });
  await setImmediate();
  assert.equal(ctx.render().loadedModelScope, "7001:synthetic-model");
  assert.equal(ctx.state.values.maxTokensInput, 2048);
  assert.equal(ctx.render().loadedPipelineProfile, null);
  ctx.pending[1].resolve({ effective: { ollama_think: "on" } });
  await setImmediate();
  assert.equal(ctx.render().loadedPipelineProfile, 7001);
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "on");
  hooks.cleanup();
});
test("ASR tab reload preserves pipeline/Thinking drafts and normalizes boolean Thinking", async () => {
  const ctx = setup();
  ctx.pending[0].resolve({});
  ctx.pending[1].resolve({ effective: { ollama_think: true } });
  await setImmediate();
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "on");
  ctx.options.pipelineDraft.edit("asrPipelineThinkSelect");
  ctx.state.values.asrPipelineThinkSelect = "off";
  ctx.render().updatePipeline("summary", { max_tokens: 4321 });
  ctx.options.tab = "models";
  ctx.render();
  ctx.options.tab = "asr";
  ctx.render();
  ctx.pending.at(-1).resolve({ effective: { ollama_think: true } });
  await setImmediate();
  assert.equal(ctx.render().pipeline.summary.max_tokens, 4321);
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "off");
  hooks.cleanup();
});
test("Settings load failures leave both scopes unavailable for saving", async () => {
  const ctx = setup();
  ctx.pending.forEach((p) => p.reject(new Error("Synthetic unavailable")));
  await setImmediate();
  assert.equal(ctx.render().loadedModelScope, "");
  assert.equal(ctx.render().loadedPipelineProfile, null);
  assert.equal(ctx.state.status, "Synthetic unavailable");
  hooks.cleanup();
});
test("Late model and pipeline responses cannot replace another profile's settings", async () => {
  const ctx = setup();
  ctx.options.id = 7002;
  ctx.options.model = "synthetic-second";
  ctx.render();
  ctx.pending
    .slice(2)
    .forEach((p) => p.resolve({ effective: { output_tokens: 4096, ollama_think: "off" } }));
  await setImmediate();
  ctx.pending
    .slice(0, 2)
    .forEach((p) => p.resolve({ effective: { output_tokens: 512, ollama_think: "on" } }));
  await setImmediate();
  assert.equal(ctx.render().loadedModelScope, "7002:synthetic-second");
  assert.equal(ctx.render().loadedPipelineProfile, 7002);
  assert.equal(ctx.state.values.maxTokensInput, 4096);
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "off");
  assert.ok(ctx.pending.slice(0, 2).every((p) => p.options.signal.aborted));
  hooks.cleanup();
});
test("ASR Thinking defaults to Off without an override, matching the runtime", async () => {
  const ctx = setup();
  ctx.pending[0].resolve({});
  ctx.pending[1].resolve({ effective: { ollama_think: "auto" }, overrides: {} });
  await setImmediate();
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "off");
  hooks.cleanup();
});
test("Model save and reset retain their original scope; late acceptance cannot hydrate another model", async () => {
  const ctx = setup();
  ctx.pending[0].resolve({});
  ctx.pending[1].resolve({});
  await setImmediate();
  const saving = ctx.render().saveModel({ maxTokensInput: 1234 }, false);
  assert.equal(ctx.pending.at(-1).options.body.profile_id, 7001);
  assert.equal(ctx.pending.at(-1).options.body.model_name, "synthetic-model");
  const old = ctx.pending.at(-1);
  ctx.options.model = "synthetic-second";
  ctx.render();
  ctx.pending.at(-1).resolve({ effective: { output_tokens: 4096 } });
  await setImmediate();
  old.resolve({ effective: { output_tokens: 1234 } });
  await saving;
  assert.equal(ctx.state.values.maxTokensInput, 4096);
  const resetting = ctx.render().resetModel();
  assert.equal(ctx.pending.at(-1).options.body.model_name, "synthetic-second");
  ctx.pending.at(-1).resolve({ defaults: { output_tokens: 2048 } });
  await resetting;
  assert.equal(ctx.state.values.maxTokensInput, 2048);
  hooks.cleanup();
});
test("Reopening discards old dirty flags and hydrates persisted values", async () => {
  const ctx = setup();
  ctx.pending[0].resolve({ effective: { output_tokens: 2048 } });
  ctx.pending[1].resolve({});
  await setImmediate();
  ctx.options.modelDraft.edit("maxTokensInput");
  ctx.state.values.maxTokensInput = 999;
  ctx.reopen();
  ctx.pending.slice(2).forEach((p) => p.resolve({ effective: { output_tokens: 2048 } }));
  await setImmediate();
  assert.equal(ctx.state.values.maxTokensInput, 2048);
  hooks.cleanup();
});

test("Pipeline save and reset use their dedicated model and accept only the captured profile scope", async () => {
  const ctx = setup();
  ctx.pending[0].resolve({});
  ctx.pending[1].resolve({});
  await setImmediate();
  ctx.render().updatePipeline("summary", { max_tokens: 4321 });
  const saving = ctx.render().savePipeline("on");
  const save = ctx.pending.at(-1);
  assert.equal(save.options.body.model_name, "__asr_pipeline__");
  assert.equal(save.options.body.pipeline.summary.max_tokens, 4321);
  save.resolve({ overrides: { ollama_think: "on", pipeline: save.options.body.pipeline } });
  await saving;
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "on");
  const resetting = ctx.render().resetPipeline();
  const reset = ctx.pending.at(-1);
  assert.equal(reset.options.body.profile_id, 7001);
  assert.equal(reset.options.body.model_name, "__asr_pipeline__");
  ctx.options.id = 7002;
  ctx.render();
  ctx.pending
    .slice(-2)
    .forEach((p) =>
      p.resolve({ overrides: { ollama_think: "on", pipeline: { summary: { max_tokens: 8000 } } } }),
    );
  await setImmediate();
  reset.resolve({ overrides: { ollama_think: "off" } });
  await resetting;
  assert.equal(ctx.render().pipeline.summary.max_tokens, 8000);
  assert.equal(ctx.state.values.asrPipelineThinkSelect, "on");
  hooks.cleanup();
});
