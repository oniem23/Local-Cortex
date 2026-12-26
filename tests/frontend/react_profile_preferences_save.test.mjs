import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import { SettingsDraft } from "../../react/src/features/settings/settingsDraft.ts";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const api = data(
  "let http;export const setHttp=fn=>http=fn;export const request=(...args)=>http(...args);",
);
const fields = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/settingsFields.ts", import.meta.url),
      "utf8",
    ),
    "fields.ts",
  )
).code;
const source = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/useProfilePreferencesSave.ts", import.meta.url),
      "utf8",
    ),
    "save.ts",
  )
).code;
const { useProfilePreferencesSave } = await import(
  data(
    source
      .replace('from "../../shared/api"', `from ${JSON.stringify(api)}`)
      .replace('from "./settingsFields"', `from ${JSON.stringify(data(fields))}`),
  )
);
const { setHttp } = await import(api);
test("Preference save retains target profile and never clears another scope draft", async () => {
  let resolve;
  const calls = [];
  setHttp((path, options) => {
    calls.push({ path, options });
    return new Promise((r) => (resolve = r));
  });
  const draft = new SettingsDraft();
  draft.enter("old");
  draft.edit("profileNameInput");
  let refreshed = 0,
    notified = 0;
  const save = useProfilePreferencesSave({
    profileId: 8001,
    draft,
    scope: "old",
    loadProfiles: async () => refreshed++,
    onProfilesChanged: () => notified++,
  });
  const pending = save({ settings: { synthetic_toggle: true } });
  draft.enter("new");
  draft.edit("profileNameInput");
  resolve({});
  await pending;
  assert.equal(calls[0].path, "/profiles/8001/preferences");
  assert.equal(calls[0].options.method, "PATCH");
  assert.deepEqual(draft.hydrate("new", { profileNameInput: "server" }), {});
  assert.equal(refreshed, 1);
  assert.equal(notified, 1);
});
test("Preference save propagates request errors and does not refresh or accept edits", async () => {
  const draft = new SettingsDraft();
  draft.enter("current");
  draft.edit("profileNameInput");
  setHttp(async () => {
    throw new Error("Synthetic save failure");
  });
  let refreshed = false;
  const save = useProfilePreferencesSave({
    profileId: 8002,
    draft,
    scope: "current",
    loadProfiles: async () => {
      refreshed = true;
    },
    onProfilesChanged: () => {},
  });
  await assert.rejects(save({ settings: {} }), /Synthetic save failure/);
  assert.equal(refreshed, false);
  assert.deepEqual(draft.hydrate("current", { profileNameInput: "server" }), {});
  const missing = useProfilePreferencesSave({
    profileId: null,
    draft,
    scope: "current",
    loadProfiles: async () => {},
    onProfilesChanged: () => {},
  });
  await assert.rejects(missing({}), /выберите профиль/);
});
