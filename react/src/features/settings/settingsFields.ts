import type { FieldValues } from "./types";
export const modelFields: Record<string, string> = {
  temperatureInput: "temperature",
  maxTokensInput: "output_tokens",
  thinkingTokensInput: "thinking_tokens",
  numCtxInput: "num_ctx",
  ollamaThinkSelect: "ollama_think",
};
export const profileFields: Record<string, string> = {
  streamingEnabledToggle: "streaming_enabled",
  chatConsoleDiagnosticsToggle: "chat_console_diagnostics_enabled",
  memTurnsInput: "mem_turns",
  maxResidentTargetModelsSelect: "max_resident_target_models",
  allowLightWithHeavyToggle: "allow_light_with_heavy",
  singleLargeTargetModelToggle: "single_large_target_model",
  preloadManualSelectToggle: "preload_model_on_manual_select",
  showRouterThinkingToggle: "show_router_thinking_toggle",
  asrFullAnalysisEnabledToggle: "asr_full_analysis_enabled",
};
export const asrFields: Record<string, string> = {
  whisperModelSelect: "studio_model",
  promptPresetSelect: "prompt_preset",
  asrBeamSizeInput: "beam_size",
  asrThreadsInput: "threads",
  asrAnalysisPromptInput: "analysis_prompt",
  asrDiagnosticsEnabledToggle: "diagnostics_enabled",
};
export const ttsFields: Record<string, string> = {
  ttsProviderSelect: "provider",
  ttsVoiceSelect: "voice_id",
};
export const visionFields: Record<string, string> = {
  chatImagesEnabledToggle: "chat_images_enabled",
  visionModelSelect: "vision_model",
  visionFallbackSelect: "vision_fallback",
  visionNumCtxInput: "vision_num_ctx",
  visionOutputTokensInput: "vision_output_tokens",
  visionOcrAssistSelect: "ocr_assist",
  visionOcrLanguageInput: "ocr_language",
  visionMaxImagesInput: "max_images_per_message",
  visionMaxFileMbInput: "chat_image_max_file_bytes",
  visionMaxTotalMbInput: "chat_image_max_total_bytes",
  visionMaxMegapixelsInput: "chat_image_max_pixels",
  visionMaxSideInput: "chat_image_max_side",
};
export const keepAliveFields: Record<string, string> = {
  ollamaKeepAlive: "ollama_keep_alive",
  autoTargetKeepAlive: "auto_target_keep_alive",
  manualKeepAlive: "manual_keep_alive",
  codeKeepAlive: "code_model_keep_alive",
  heavyKeepAlive: "heavy_model_keep_alive",
  routerKeepAlive: "router_keep_alive",
};
export const defaults: FieldValues = {
  temperatureInput: 0.25,
  maxTokensInput: 512,
  thinkingTokensInput: 4096,
  numCtxInput: 32768,
  memTurnsInput: 6,
  streamingEnabledToggle: true,
  chatConsoleDiagnosticsToggle: false,
  allowLightWithHeavyToggle: false,
  preloadManualSelectToggle: false,
  showRouterThinkingToggle: false,
  asrFullAnalysisEnabledToggle: false,
  ollamaThinkSelect: "auto",
  maxResidentTargetModelsSelect: 1,
  singleLargeTargetModelToggle: true,
  ollamaKeepAliveInput: 5,
  ollamaKeepAliveUnitSelect: "m",
  autoTargetKeepAliveInput: 4,
  autoTargetKeepAliveUnitSelect: "m",
  manualKeepAliveInput: 5,
  manualKeepAliveUnitSelect: "m",
  codeKeepAliveInput: 2,
  codeKeepAliveUnitSelect: "m",
  heavyKeepAliveInput: 60,
  heavyKeepAliveUnitSelect: "s",
  routerKeepAliveInput: 2,
  routerKeepAliveUnitSelect: "m",
  whisperModelSelect: "large-v3-turbo",
  promptPresetSelect: "ru",
  asrBeamSizeInput: 5,
  asrThreadsInput: 4,
  asrAnalysisPromptInput: "",
  asrDiagnosticsEnabledToggle: false,
  asrPipelineThinkSelect: "off",
  ttsProviderSelect: "piper",
  ttsVoiceSelect: "",
  chatImagesEnabledToggle: true,
  visionModelSelect: "auto",
  visionFallbackSelect: "vision_context",
  visionNumCtxInput: 8192,
  visionOutputTokensInput: 1024,
  visionOcrAssistSelect: "auto",
  visionOcrLanguageInput: "",
  visionMaxImagesInput: 1,
  visionMaxFileMbInput: 20,
  visionMaxTotalMbInput: 40,
  visionMaxMegapixelsInput: 16,
  visionMaxSideInput: 4096,
};
export function fieldPatch(
  mapping: Record<string, string>,
  values: FieldValues,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(mapping).map(([field, key]) => [key, values[field] ?? null]),
  );
}
export function valuesFrom(
  mapping: Record<string, string>,
  data: Record<string, unknown>,
): FieldValues {
  return Object.fromEntries(
    Object.entries(mapping)
      .filter(([, key]) => data[key] !== undefined && data[key] !== null)
      .map(([field, key]) => [field, data[key] as string | number | boolean]),
  );
}
export function keepAliveValues(data: Record<string, unknown>): FieldValues {
  const values: FieldValues = {};
  for (const [field, key] of Object.entries(keepAliveFields)) {
    const match = String(data[key] || "").match(/^(\d+(?:\.\d+)?)\s*([smh])?$/);
    if (match) {
      values[field + "Input"] = match[1];
      values[field + "UnitSelect"] = match[2] || "s";
    }
  }
  return values;
}
export function keepAlivePatch(values: FieldValues) {
  return Object.fromEntries(
    Object.entries(keepAliveFields).map(([field, key]) => [
      key,
      `${Math.max(0, Number(values[field + "Input"]) || 0)}${values[field + "UnitSelect"] || "m"}`,
    ]),
  );
}
