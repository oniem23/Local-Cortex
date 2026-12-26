import { request } from "../../shared/api";
import {
  asrFields,
  ttsFields,
  profileFields,
  visionFields,
  keepAliveFields,
} from "./settingsFields";
import type { SettingsDraft } from "./settingsDraft";
interface SaveOptions {
  profileId: number | null;
  draft: SettingsDraft;
  scope: string;
  loadProfiles(): Promise<void>;
  onProfilesChanged(): void;
}
/** Each render captures its target profile and scope before asynchronous saving. */
export function useProfilePreferencesSave({
  profileId,
  draft,
  scope,
  loadProfiles,
  onProfilesChanged,
}: SaveOptions) {
  return async (body: Record<string, unknown>) => {
    if (!profileId) throw new Error("Сначала выберите профиль.");
    await request(`/profiles/${profileId}/preferences`, { method: "PATCH", body });
    const savedFields = Object.entries(body).flatMap(([group, entries]) => {
      const mapping =
        group === "asr"
          ? asrFields
          : group === "tts"
            ? ttsFields
            : { ...profileFields, ...visionFields, ...keepAliveFields };
      return Object.entries(mapping).flatMap(([field, key]) =>
        Object.hasOwn(entries as object, key)
          ? Object.hasOwn(keepAliveFields, field)
            ? [`${field}Input`, `${field}UnitSelect`]
            : [field]
          : [],
      );
    });
    draft.accept(scope, savedFields);
    await loadProfiles();
    onProfilesChanged();
  };
}
