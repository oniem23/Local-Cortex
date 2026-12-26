import { request } from "../../shared/api";
import { keepAlivePatch, fieldPatch, modelFields } from "./settingsFields";
import type { FieldValue, FieldValues } from "./types";
export interface ModelSettings {
  defaults?: Record<string, unknown>;
  effective?: Record<string, unknown>;
  overrides?: Record<string, unknown>;
}
export interface PipelineStage {
  enabled: boolean;
  model: string;
  temperature: number;
  max_tokens: number;
}

export async function saveModelSettings(
  profileId: number | null,
  model: string,
  values: FieldValues,
  modelOverrides: Record<string, unknown>,
  supportsThinking: boolean,
) {
  const ka = keepAlivePatch(values);
  const saved = await request<ModelSettings>("/model_settings", {
    method: "POST",
    body: {
      ...modelOverrides,
      profile_id: profileId,
      model_name: model,
      ...Object.fromEntries(
        Object.entries(fieldPatch(modelFields, values)).map(([key, value]) => [
          key,
          value === "" ? null : value,
        ]),
      ),
      ollama_keep_alive: ka.ollama_keep_alive,
      ollama_think: supportsThinking ? values.ollamaThinkSelect : null,
    },
  });
  return { saved, keepAlive: ka };
}
export function resetModelSettings(profileId: number, model: string) {
  return request<ModelSettings>("/model_settings/reset_to_defaults", {
    method: "POST",
    body: { profile_id: profileId, model_name: model },
  });
}
export async function savePipelineSettings(
  profileId: number | null,
  thinking: FieldValue,
  pipeline: Record<string, PipelineStage>,
  stages: readonly (readonly [string, string])[],
) {
  for (const [key, label] of stages) {
    const stage = pipeline[key];
    if (
      !Number.isFinite(stage.temperature) ||
      stage.temperature < 0 ||
      stage.temperature > 2 ||
      !Number.isInteger(stage.max_tokens) ||
      stage.max_tokens < 1
    )
      throw new Error(
        `${label}: temperature должна быть от 0 до 2, max tokens — положительным целым числом.`,
      );
  }
  const saved = await request<ModelSettings>("/model_settings", {
    method: "POST",
    body: {
      profile_id: profileId,
      model_name: "__asr_pipeline__",
      ollama_think: thinking,
      pipeline,
    },
  });
  return saved;
}
