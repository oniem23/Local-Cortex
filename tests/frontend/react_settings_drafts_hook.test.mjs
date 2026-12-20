import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transformWithOxc } from "vite";
import * as hooks from "../helpers/react_hook_harness.mjs";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const source = (
  await transformWithOxc(
    await readFile(
      new URL("../../react/src/features/settings/useSettingsDrafts.ts", import.meta.url),
      "utf8",
    ),
    "drafts.ts",
  )
).code;
const { useSettingsDrafts } = await import(
  data(
    source
      .replace(
        'from "react"',
        `from ${JSON.stringify(new URL("../helpers/react_hook_harness.mjs", import.meta.url).href)}`,
      )
      .replace(
        'from "./settingsDraft"',
        `from ${JSON.stringify(new URL("../../react/src/features/settings/settingsDraft.ts", import.meta.url).href)}`,
      ),
  )
);
test("Settings draft owners persist and only the changed scope loses dirty fields", () => {
  hooks.reset();
  const state = { viewRevision: 0, profileId: 8001, model: "synthetic-a", creatingProfile: false };
  const render = () => {
    hooks.begin();
    return useSettingsDrafts(state);
  };
  let owner = render();
  const original = owner.profileDraft;
  owner.profileDraft.edit("profile");
  owner.modelDraft.edit("model");
  owner.pipelineDraft.edit("pipeline");
  state.model = "synthetic-b";
  owner = render();
  assert.equal(owner.profileDraft, original);
  assert.deepEqual(owner.profileDraft.hydrate(owner.profileScope, { profile: "server" }), {});
  assert.deepEqual(owner.modelDraft.hydrate(owner.modelScope, { model: "server" }), {
    model: "server",
  });
  assert.deepEqual(owner.pipelineDraft.hydrate(owner.pipelineScope, { pipeline: "server" }), {});
  state.creatingProfile = true;
  owner = render();
  assert.deepEqual(owner.profileDraft.hydrate(owner.profileScope, { profile: "server" }), {
    profile: "server",
  });
  owner.profileDraft.edit("profile");
  state.viewRevision++;
  const oldScope = owner.profileScope;
  owner = render();
  assert.equal(owner.profileDraft.matches(oldScope), false);
  assert.deepEqual(owner.profileDraft.hydrate(owner.profileScope, { profile: "fresh" }), {
    profile: "fresh",
  });
  state.profileId = 8002;
  owner = render();
  assert.deepEqual(owner.pipelineDraft.hydrate(owner.pipelineScope, { pipeline: "fresh" }), {
    pipeline: "fresh",
  });
});
