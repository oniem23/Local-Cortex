import type { ModelSettings, PipelineStage } from "./settingsModelPersistence";
import { defaults, modelFields, valuesFrom, keepAliveValues } from "./settingsFields";
import type { FieldValues } from "./types";

export const stages = [
  ["cleaner", "Очистка"],
  ["segmenter", "Сегменты"],
  ["speaker_resolver", "Роли"],
  ["structurer", "Структура"],
  ["summary", "Саммари"],
] as const;
export const initialPipeline: Record<string, PipelineStage> = {
  cleaner: { enabled: false, model: "qwen2.5:7b-instruct", temperature: 0, max_tokens: 6000 },
  segmenter: { enabled: false, model: "qwen2.5:7b-instruct", temperature: 0.05, max_tokens: 6000 },
  speaker_resolver: {
    enabled: false,
    model: "qwen2.5:7b-instruct",
    temperature: 0,
    max_tokens: 3000,
  },
  structurer: { enabled: true, model: "qwen3:8b", temperature: 0.05, max_tokens: 6000 },
  summary: { enabled: true, model: "qwen3:8b", temperature: 0.05, max_tokens: 7000 },
};
export const pipelineCatalog = [
  "qwen2.5:7b-instruct",
  "qwen2.5:3b-instruct",
  "qwen3:8b",
  "qwen3:4b",
  "mistral-nemo:12b",
  "qwen2.5-coder:7b",
  "deepseek-coder:6.7b",
];
export const pipelineRecommendations: Record<string, string> = {
  cleaner: "Базовый качественный вариант для очистки длинных встреч; 3B — быстрый fallback.",
  segmenter: "Разбиение transcript на смысловые сегменты; 3B — для скорости.",
  speaker_resolver: "Сопоставление ролей и говорящих; 3B — для скорости.",
  structurer: "Решения, задачи, риски и открытые вопросы.",
  summary: "Основной вариант для summary.",
};
function effectiveValues(data: ModelSettings): Record<string, unknown> {
  return {
    ...data.defaults,
    ...data.effective,
    ...Object.fromEntries(
      Object.entries(data.overrides || {}).filter(([, value]) => value != null),
    ),
  };
}
export function modelFormValues(data: ModelSettings): FieldValues {
  const effective = effectiveValues(data);
  return {
    ...Object.fromEntries(Object.keys(modelFields).map((field) => [field, defaults[field]])),
    ollamaKeepAliveInput: defaults.ollamaKeepAliveInput,
    ollamaKeepAliveUnitSelect: defaults.ollamaKeepAliveUnitSelect,
    ...valuesFrom(modelFields, effective),
    ...Object.fromEntries(
      Object.entries(keepAliveValues(effective)).filter(([field]) =>
        field.startsWith("ollamaKeepAlive"),
      ),
    ),
    ollamaThinkSelect:
      effective.ollama_think === true
        ? "on"
        : effective.ollama_think === false
          ? "off"
          : String(effective.ollama_think || "auto"),
  };
}
export const profileDefaults = Object.fromEntries(
  Object.entries(defaults).filter(
    ([field]) =>
      !(field in modelFields) &&
      !field.startsWith("ollamaKeepAlive") &&
      field !== "asrPipelineThinkSelect",
  ),
);
function pipelineValues(data: ModelSettings): Record<string, PipelineStage> {
  return Object.fromEntries(
    stages.map(([key]) => [
      key,
      {
        ...initialPipeline[key],
        ...(data.defaults?.pipeline as Record<string, Partial<PipelineStage>> | undefined)?.[key],
        ...(data.effective?.pipeline as Record<string, Partial<PipelineStage>> | undefined)?.[key],
        ...(data.overrides?.pipeline as Record<string, Partial<PipelineStage>> | undefined)?.[key],
      },
    ]),
  );
}
export function pipelineFormValues(data: ModelSettings): FieldValues {
  // The ASR runtime defaults to Off when no pipeline override was saved.
  const value =
    data.overrides && data.overrides.ollama_think == null
      ? "off"
      : effectiveValues(data).ollama_think;
  const raw = String(value ?? "off")
    .trim()
    .toLowerCase();
  const thinking = ["on", "true", "1", "yes", "think"].includes(raw)
    ? "on"
    : raw === "auto"
      ? "auto"
      : "off";
  return {
    asrPipelineThinkSelect: thinking,
    ...Object.fromEntries(
      Object.entries(pipelineValues(data)).flatMap(([stage, fields]) =>
        Object.entries(fields).map(([field, value]) => [`${stage}.${field}`, value]),
      ),
    ),
  };
}
