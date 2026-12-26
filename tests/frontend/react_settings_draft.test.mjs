import assert from "node:assert/strict";
import test from "node:test";
import { SettingsDraft } from "../../react/src/features/settings/settingsDraft.ts";

test("Autosave refresh preserves unrelated profile and Vision drafts", () => {
  const draft = new SettingsDraft();
  draft.enter("dialog-1:alpha");
  draft.edit("profileDescriptionInput");
  draft.edit("visionOutputTokensInput");
  draft.edit("streamingEnabledToggle");
  // Only the adjacent toggle was accepted by the server.
  draft.accept("dialog-1:alpha", ["streamingEnabledToggle"]);
  const values = {
    profileDescriptionInput: "Synthetic unsaved description",
    visionOutputTokensInput: 1536,
    streamingEnabledToggle: true,
  };
  Object.assign(
    values,
    draft.hydrate("dialog-1:alpha", {
      profileDescriptionInput: "Synthetic stored description",
      visionOutputTokensInput: 1024,
      streamingEnabledToggle: false,
    }),
  );
  assert.deepEqual(values, {
    profileDescriptionInput: "Synthetic unsaved description",
    visionOutputTokensInput: 1536,
    streamingEnabledToggle: false,
  });
});

test("Model reset accepts only model fields and preserves a profile draft", () => {
  const profile = new SettingsDraft(),
    model = new SettingsDraft();
  profile.enter("dialog-1:alpha");
  model.enter("dialog-1:alpha:model-a");
  profile.edit("memTurnsInput");
  model.edit("maxTokensInput");
  model.accept("dialog-1:alpha:model-a", ["maxTokensInput"]);
  assert.deepEqual(model.hydrate("dialog-1:alpha:model-a", { maxTokensInput: 512 }), {
    maxTokensInput: 512,
  });
  assert.deepEqual(profile.hydrate("dialog-1:alpha", { memTurnsInput: 6 }), {});
});

test("Changing scope or reopening uses stored values; late acknowledgements cannot clear new edits", () => {
  const draft = new SettingsDraft();
  draft.enter("dialog-1:alpha");
  draft.edit("profileDescriptionInput");
  draft.enter("dialog-1:beta");
  assert.deepEqual(draft.hydrate("dialog-1:beta", { profileDescriptionInput: "Synthetic Beta" }), {
    profileDescriptionInput: "Synthetic Beta",
  });
  draft.edit("profileDescriptionInput");
  draft.accept("dialog-1:alpha", ["profileDescriptionInput"]);
  assert.deepEqual(draft.hydrate("dialog-1:beta", { profileDescriptionInput: "Old Beta" }), {});
  assert.deepEqual(draft.hydrate("dialog-1:alpha", { profileDescriptionInput: "Late Alpha" }), {});
  draft.enter("dialog-2:beta");
  assert.deepEqual(draft.hydrate("dialog-2:beta", { profileDescriptionInput: "Stored Beta" }), {
    profileDescriptionInput: "Stored Beta",
  });
});
