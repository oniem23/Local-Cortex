import { useRef } from "react";
import { SettingsDraft } from "./settingsDraft";
interface DraftScope {
  viewRevision: number;
  profileId: number | null;
  model: string;
  creatingProfile: boolean;
}
/** Scoped drafts persist across renders; changing one scope clears only its dirty fields. */
export function useSettingsDrafts({ viewRevision, profileId, model, creatingProfile }: DraftScope) {
  const profileDraft = useRef(new SettingsDraft()).current;
  const modelDraft = useRef(new SettingsDraft()).current;
  const pipelineDraft = useRef(new SettingsDraft()).current;
  const profileScope = `${viewRevision}:${profileId}:${creatingProfile}`;
  const modelScope = `${viewRevision}:${profileId}:${model}`;
  const pipelineScope = `${viewRevision}:${profileId}`;
  profileDraft.enter(profileScope);
  modelDraft.enter(modelScope);
  pipelineDraft.enter(pipelineScope);
  return { profileDraft, modelDraft, pipelineDraft, profileScope, modelScope, pipelineScope };
}
