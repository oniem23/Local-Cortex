import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { transformWithOxc } from "vite";
import test from "node:test";

const source = await readFile(
  new URL("../../react/src/features/settings/SettingsDialog.tsx", import.meta.url),
  "utf8",
);
// Execute the actual loader callbacks with isolated HTTP/state adapters.
const loaders = source.slice(
  source.indexOf("  const inventoryRequests ="),
  source.indexOf("  const loadCache ="),
);
const compiled = (
  await transformWithOxc(
    `export function setup(request) {
const state = {}; const useRef = current => ({current}); const useCallback = fn => fn;
const transferView = {current: {revision: 0}};
const setProfilesView = value => state.profilesView = value;
const setProfiles = value => state.profiles = value;
const setInventory = value => state.models = value;
const setAsrModels = value => state.asr = value;
const setTtsModels = value => state.tts = value;
const setVoices = value => state.voices = value;
const setTtsVoicesView = value => state.voicesView = value;
const errorMessage = error => error.message;
const observeDownloads = () => {};
const modelId = item => item.name || item.id || item;
const notifyInventory = (kind, entries) => (state.notifications ||= []).push({kind, entries});
const setExtraDownloads = update => state.downloads = update(state.downloads || {});
${loaders}
return {state, loadProfiles, loadModels, loadAsr, loadTts};
}`,
    "loaders.ts",
  )
).code;
const { setup } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

for (const [loader, key] of [
  ["loadProfiles", "profiles"],
  ["loadModels", "models"],
  ["loadAsr", "asr"],
  ["loadTts", "tts"],
]) {
  test(`Settings ${key} ignores older inventory responses`, async () => {
    const pending = [];
    const api = setup(() => new Promise((resolve) => pending.push(resolve)));
    const old = api[loader]();
    const split = pending.length;
    const fresh = api[loader]();
    const payload = (marker) =>
      key === "profiles"
        ? { profiles: [marker] }
        : key === "models"
          ? { installed: [marker] }
          : { items: [marker], downloads: [marker] };
    pending.slice(split).forEach((resolve) => resolve(payload("fresh")));
    await fresh;
    pending.slice(0, split).forEach((resolve) => resolve(payload("old")));
    await old;
    assert.deepEqual(api.state[key], key === "models" ? { installed: ["fresh"] } : ["fresh"]);
    if (key === "tts") assert.deepEqual(api.state.voices, ["fresh"]);
  });
}

test("Local TTS voices remain selectable when the remote catalog fails", async () => {
  const api = setup(async (url) => {
    if (url === "/tts/voice-library") throw new Error("Synthetic catalog unavailable");
    return { items: url === "/tts/voices" ? ["synthetic-local"] : [] };
  });
  await assert.rejects(api.loadTts(), /Synthetic catalog unavailable/);
  assert.deepEqual(api.state.voices, ["synthetic-local"]);
  assert.equal(api.state.voicesView, 0);
});

test("A failed local TTS refresh invalidates readiness without claiming an empty library", async () => {
  let fails = false;
  const api = setup(async (url) => {
    if (fails && url === "/tts/voices") throw new Error("Synthetic local list unavailable");
    return { items: ["synthetic-local"] };
  });
  await api.loadTts();
  fails = true;
  await assert.rejects(api.loadTts(), /Synthetic local list unavailable/);
  assert.equal(api.state.voicesView, -1);
  assert.deepEqual(api.state.voices, ["synthetic-local"]);
});

test("An Ollama runtime error carried by HTTP 200 does not replace the last valid inventory", async () => {
  let fails = false;
  const api = setup(async () =>
    fails
      ? { installed: [], error: "model_runtime_unavailable" }
      : { installed: [{ name: "synthetic-model" }] },
  );
  await api.loadModels();
  fails = true;
  await assert.rejects(api.loadModels(), /Ollama/);
  assert.deepEqual(api.state.models.installed, [{ name: "synthetic-model" }]);
});

test("Explicit TTS catalog refresh bypasses the remote catalog cache", async () => {
  const urls = [];
  const api = setup(async (url) => {
    urls.push(url);
    return { items: [] };
  });
  await api.loadTts(true);
  assert.ok(urls.includes("/tts/voice-library?force_refresh=true"));
  assert.ok(urls.includes("/tts/voices"));
});
