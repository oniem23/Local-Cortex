import { useEffect, useState } from "react";
import { request, errorMessage } from "../../shared/api";
import type { SettingsDraft } from "./settingsDraft";
import type { FieldValues } from "./types";
import { initialPipeline, stages, modelFormValues, pipelineFormValues } from "./settingsFormValues";
import {
  saveModelSettings,
  resetModelSettings,
  savePipelineSettings,
  type ModelSettings,
  type PipelineStage,
} from "./settingsModelPersistence";
import { modelFields } from "./settingsFields";
interface Options {
  open: boolean;
  id: number | null;
  model: string;
  tab: string;
  modelDraft: SettingsDraft;
  modelScope: string;
  pipelineDraft: SettingsDraft;
  pipelineScope: string;
  patch(values: FieldValues): void;
  setStatus(message: string): void;
}
/** Own model/pipeline hydration and acceptance; every response retains its render scope. */
export function useSettingsModelDrafts({
  open,
  id,
  model,
  tab,
  modelDraft,
  modelScope,
  pipelineDraft,
  pipelineScope,
  patch,
  setStatus,
}: Options) {
  const [pipeline, setPipeline] = useState(initialPipeline);
  const [modelOverrides, setModelOverrides] = useState<Record<string, unknown>>({});
  const [loadedModelScope, setLoadedModelScope] = useState("");
  const [loadedPipelineProfile, setLoadedPipelineProfile] = useState<number | null>(null);
  const applyPipelineSettings = (data: ModelSettings, scope: string, accepted = false) => {
    if (!pipelineDraft.matches(scope)) return;
    const snapshot = pipelineFormValues(data);
    if (accepted) pipelineDraft.accept(scope, Object.keys(snapshot));
    const clean = pipelineDraft.hydrate(scope, snapshot);
    if (clean.asrPipelineThinkSelect !== undefined)
      patch({ asrPipelineThinkSelect: clean.asrPipelineThinkSelect });
    setPipeline(
      (current) =>
        Object.fromEntries(
          stages.map(([key]) => [
            key,
            {
              ...current[key],
              ...Object.fromEntries(
                Object.entries(clean)
                  .filter(([field]) => field.startsWith(`${key}.`))
                  .map(([field, value]) => [field.slice(key.length + 1), value]),
              ),
            },
          ]),
        ) as Record<string, PipelineStage>,
    );
  };
  useEffect(() => {
    setLoadedModelScope("");
    if (!open || !id || !model) return;
    const controller = new AbortController();
    void request<ModelSettings>(
      `/model_settings?profile_id=${id}&model_name=${encodeURIComponent(model)}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (controller.signal.aborted || !modelDraft.matches(modelScope)) return;
        setModelOverrides(data.overrides || {});
        setLoadedModelScope(`${id}:${model}`);
        patch(modelDraft.hydrate(modelScope, modelFormValues(data)));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setStatus(errorMessage(error));
      });
    return () => controller.abort();
  }, [open, id, model, modelScope, modelDraft]);
  useEffect(() => {
    setLoadedPipelineProfile(null);
    if (!open || !id || tab !== "asr") return;
    const controller = new AbortController();
    void request<ModelSettings>(`/model_settings?profile_id=${id}&model_name=__asr_pipeline__`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted || !pipelineDraft.matches(pipelineScope)) return;
        applyPipelineSettings(data, pipelineScope);
        setLoadedPipelineProfile(id);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setStatus(errorMessage(error));
      });
    return () => controller.abort();
  }, [open, id, tab, pipelineScope, pipelineDraft]);

  function applyModelSettings(data: ModelSettings) {
    if (!modelDraft.matches(modelScope)) return;
    modelDraft.accept(modelScope, [
      ...Object.keys(modelFields),
      "ollamaKeepAliveInput",
      "ollamaKeepAliveUnitSelect",
    ]);
    setModelOverrides(data.overrides || {});
    patch(modelDraft.hydrate(modelScope, modelFormValues(data)));
  }
  async function saveModel(values: FieldValues, supportsThinking: boolean) {
    const result = await saveModelSettings(id, model, values, modelOverrides, supportsThinking);
    applyModelSettings(result.saved);
    return result.keepAlive;
  }
  async function resetModel() {
    if (!id) throw new Error("Выберите профиль.");
    const result = await resetModelSettings(id, model);
    applyModelSettings(result);
    return result;
  }
  async function savePipeline(thinking: FieldValues[string]) {
    const result = await savePipelineSettings(id, thinking, pipeline, stages);
    applyPipelineSettings(result, pipelineScope, true);
  }
  async function resetPipeline() {
    if (!id) throw new Error("Выберите профиль.");
    const result = await resetModelSettings(id, "__asr_pipeline__");
    applyPipelineSettings(result, pipelineScope, true);
  }
  function updatePipeline(stage: string, change: Partial<PipelineStage>) {
    Object.keys(change).forEach((field) => pipelineDraft.edit(`${stage}.${field}`));
    setPipeline((current) => ({ ...current, [stage]: { ...current[stage], ...change } }));
  }
  return {
    pipeline,
    loadedModelScope,
    loadedPipelineProfile,
    saveModel,
    resetModel,
    savePipeline,
    resetPipeline,
    updatePipeline,
  };
}
