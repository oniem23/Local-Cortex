import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { transformWithOxc } from "vite";

const source = await readFile(
  new URL("../../react/src/features/settings/SettingsDialog.tsx", import.meta.url),
  "utf8",
);
const fields = await transformWithOxc(
  await readFile(
    new URL("../../react/src/features/settings/settingsFields.ts", import.meta.url),
    "utf8",
  ),
  "settingsFields.ts",
);
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const helpers = source.slice(
  source.indexOf("const stages ="),
  source.indexOf("const numericFields ="),
);
const effects = source.slice(
  source.indexOf('  useEffect(() => {\n    setLoadedModelScope("");'),
  source.indexOf("  // Export observation is owned by useModelExportTask."),
);
const pipelineApply = source.slice(
  source.indexOf("  const applyPipelineSettings ="),
  source.indexOf("  // Inventory loading is owned by useSettingsInventory."),
);
// Execute the actual loading effects, including their AbortControllers, against
// deferred synthetic HTTP. This harness does not mount React or render a browser.
const compiled = (
  await transformWithOxc(
    `
import {defaults, modelFields, valuesFrom, keepAliveValues} from ${JSON.stringify(moduleUrl(fields.code))};
import {SettingsDraft} from ${JSON.stringify(new URL("../../react/src/features/settings/settingsDraft.ts", import.meta.url).href)};
${helpers}
export function setup(request, state = {}, id = 7001, model = 'synthetic-model') {
const effects = [];
const useEffect = callback => effects.push(callback);
const open = true, tab = 'asr', profiles = [];
const modelScope = String(id) + ':' + model;
const modelDraft = {hydrate: (_scope, values) => values};
const pipelineScope = String(id);
const pipelineDraft = state.draft ||= new SettingsDraft();
pipelineDraft.enter(pipelineScope);
const patch = values => state.values = {...state.values, ...values};
const putText = (key, value) => (state.text ||= {})[key] = value;
const setLoadedModelScope = value => state.modelScope = value;
const setLoadedPipelineProfile = value => state.pipelineProfile = value;
const setModelOverrides = value => state.overrides = value;
const setPipeline = value => state.pipeline = typeof value === 'function' ? value(state.pipeline || initialPipeline) : value;
const setStatus = value => state.status = value;
const errorMessage = error => error.message;
const loadCache = async () => {};
${pipelineApply}
${effects}
const cleanups = effects.map(effect => effect());
return {state, cleanup: () => cleanups.forEach(cleanup => cleanup?.())};
}`,
    "settings-loading.ts",
  )
).code;
const { setup } = await import(moduleUrl(compiled));
const deferredApi = () => {
  const pending = [];
  return {
    pending,
    request: (url, options) =>
      new Promise((resolve, reject) => pending.push({ url, options, resolve, reject })),
  };
};

test("Settings waits for successful model and pipeline responses before marking scope ready", async () => {
  const api = deferredApi();
  const state = { modelScope: "old:model", pipelineProfile: 7000 };
  const mounted = setup(api.request, state);
  try {
    assert.equal(state.modelScope, "");
    assert.equal(state.pipelineProfile, null);
    api.pending[0].resolve({ effective: { output_tokens: 2048 } });
    await setImmediate();
    assert.equal(state.modelScope, "7001:synthetic-model");
    assert.equal(state.values.maxTokensInput, 2048);
    assert.equal(state.pipelineProfile, null);
    api.pending[1].resolve({ effective: { ollama_think: "on" } });
    await setImmediate();
    assert.equal(state.pipelineProfile, 7001);
    assert.equal(state.values.asrPipelineThinkSelect, "on");
  } finally {
    mounted.cleanup();
  }
});

test("ASR tab reload preserves pipeline/Thinking drafts and normalizes boolean Thinking", async () => {
  const api = deferredApi();
  const old = setup(api.request);
  api.pending[0].resolve({});
  api.pending[1].resolve({ effective: { ollama_think: true } });
  await setImmediate();
  assert.equal(old.state.values.asrPipelineThinkSelect, "on");
  old.state.draft.edit("summary.max_tokens");
  old.state.draft.edit("asrPipelineThinkSelect");
  old.state.pipeline.summary.max_tokens = 4321;
  old.state.values.asrPipelineThinkSelect = "off";
  old.cleanup();
  const returned = setup(api.request, old.state);
  try {
    api.pending.slice(2).forEach((item) => item.resolve({ effective: { ollama_think: true } }));
    await setImmediate();
    assert.equal(returned.state.pipeline.summary.max_tokens, 4321);
    assert.equal(returned.state.values.asrPipelineThinkSelect, "off");
  } finally {
    returned.cleanup();
  }
});

test("Settings load failures leave both scopes unavailable for saving", async () => {
  const api = deferredApi();
  const mounted = setup(api.request);
  try {
    api.pending.forEach((item) => item.reject(new Error("Synthetic unavailable")));
    await setImmediate();
    assert.equal(mounted.state.modelScope, "");
    assert.equal(mounted.state.pipelineProfile, null);
    assert.equal(mounted.state.status, "Synthetic unavailable");
  } finally {
    mounted.cleanup();
  }
});

test("Late model and pipeline responses cannot replace another profile's settings", async () => {
  const api = deferredApi();
  const old = setup(api.request);
  old.cleanup();
  const current = setup(api.request, old.state, 7002, "synthetic-second");
  try {
    api.pending
      .slice(2)
      .forEach((item) => item.resolve({ effective: { output_tokens: 4096, ollama_think: "off" } }));
    await setImmediate();
    api.pending
      .slice(0, 2)
      .forEach((item) => item.resolve({ effective: { output_tokens: 512, ollama_think: "on" } }));
    await setImmediate();
    assert.equal(current.state.modelScope, "7002:synthetic-second");
    assert.equal(current.state.pipelineProfile, 7002);
    assert.equal(current.state.values.maxTokensInput, 4096);
    assert.equal(current.state.values.asrPipelineThinkSelect, "off");
    assert.ok(api.pending.slice(0, 2).every((item) => item.options.signal.aborted));
  } finally {
    current.cleanup();
  }
});

test("ASR Thinking defaults to Off without an override, matching the runtime", async () => {
  const api = deferredApi();
  const mounted = setup(api.request);
  try {
    api.pending[0].resolve({});
    api.pending[1].resolve({ effective: { ollama_think: "auto" }, overrides: {} });
    await setImmediate();
    assert.equal(mounted.state.values.asrPipelineThinkSelect, "off");
  } finally {
    mounted.cleanup();
  }
});
