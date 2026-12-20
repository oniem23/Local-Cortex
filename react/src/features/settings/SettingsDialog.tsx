import settingsCards from "./SettingsCards.module.css";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import settingsPanel from "./SettingsPanel.module.css";
import fields from "../../components/Fields.module.css";
import settingsTabs from "./SettingsTabs.module.css";
import styles from "./AsrSettings.module.css";
import {
  saveModelSettings,
  resetModelSettings,
  savePipelineSettings,
  type ModelSettings,
  type PipelineStage,
} from "./settingsModelPersistence";
import { useProfilePreferencesSave } from "./useProfilePreferencesSave";
import { useSettingsInventory, type SettingsProfile } from "./useSettingsInventory";
import { Switch } from "../../components/Switch";
import { WindowShell, Tabs, Checkbox } from "../../components";
import { readStored, writeStored } from "../../shared/storage";
import type { TransferTask } from "./modelTransfer";
import { useModelExportTask } from "./useModelExportTask";
import { buildSelectableChatModels } from "../../../../frontend/js/chat_model_catalog.mjs";
import { parseOllamaInstallInput } from "../../../../frontend/js/ollama_install.mjs";
import { Select } from "../../components/Select";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDialogKeyboard } from "../../shared/useDialogKeyboard";
import { cachedAdminToken, errorMessage, privilegedRequest, request } from "../../shared/api";
import { ModelLibrary, modelId, modelSearchText } from "../model-library/ModelLibrary";
import type { LibraryModel } from "../model-library/ModelLibrary";
import { ProfileSettings } from "./ProfileSettings";
import { LlmSettings } from "./LlmSettings";
import { VisionSettings } from "./VisionSettings";
import { AsrSettings } from "./AsrSettings";
import { TtsSettings } from "./TtsSettings";
import { SystemSettings } from "./SystemSettings";
import { AnalyticsSettings } from "./AnalyticsSettings";
import { PluginSettings } from "./PluginSettings";
import { SettingsDownloads, formatBytes } from "./SettingsDownloads";
import {
  expectedShutdownError,
  waitForBackendRestart,
  runtimeRequirements,
} from "./runtimeMaintenance";
import type { ModelDownload as Download } from "./SettingsDownloads";
import {
  asrFields,
  defaults,
  fieldPatch,
  keepAliveValues,
  modelFields,
  profileFields,
  ttsFields,
  valuesFrom,
  visionFields,
} from "./settingsFields";
import type { FieldValue, FieldValues, SettingsPanelProps } from "./types";
import { useSettingsDrafts } from "./useSettingsDrafts";
import { downloadActive, downloadKey, downloadTarget, mergeDownloads } from "./modelOperations";

interface ExportModel {
  id: string;
  name?: string;
  title?: string;
  model_id?: string;
  family?: string;
  size?: number;
  selectable?: boolean;
  reason?: string;
  size_bytes?: number;
}
export interface SettingsDialogProps {
  open: boolean;
  onClose(): void;
  profileId: number | null;
  sessionId: string | null;
  onProfilesChanged(): void;
  onModelsChanged(kind?: "chat" | "asr" | "tts"): void;
  onModelSettingsChanged?(): void;
  onProfileSelect?(id: number): void;
  onModelSelect?(id: string): void;
  selectedModel?: string;
  initialTab?: string;
}
const tabs = [
  ["profile", "Профиль"],
  ["models", "Чат / LLM"],
  ["vision", "Vision"],
  ["asr", "ASR"],
  ["tts", "TTS"],
  ["plugins", "Plugins"],
  ["analytics", "Аналитика"],
  ["system", "Система"],
] as const;
const stages = [
  ["cleaner", "Очистка"],
  ["segmenter", "Сегменты"],
  ["speaker_resolver", "Роли"],
  ["structurer", "Структура"],
  ["summary", "Саммари"],
] as const;
const initialPipeline: Record<string, PipelineStage> = {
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
const pipelineCatalog = [
  "qwen2.5:7b-instruct",
  "qwen2.5:3b-instruct",
  "qwen3:8b",
  "qwen3:4b",
  "mistral-nemo:12b",
  "qwen2.5-coder:7b",
  "deepseek-coder:6.7b",
];
const pipelineRecommendations: Record<string, string> = {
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
function modelFormValues(data: ModelSettings): FieldValues {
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
const profileDefaults = Object.fromEntries(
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
function pipelineFormValues(data: ModelSettings): FieldValues {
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
const numericFields = new Set([
  "temperatureInput",
  "maxTokensInput",
  "thinkingTokensInput",
  "numCtxInput",
  "memTurnsInput",
  "maxResidentTargetModelsSelect",
  "asrBeamSizeInput",
  "asrThreadsInput",
  "visionNumCtxInput",
  "visionOutputTokensInput",
  "visionMaxImagesInput",
  "visionMaxFileMbInput",
  "visionMaxTotalMbInput",
  "visionMaxMegapixelsInput",
  "visionMaxSideInput",
]);
const mb = 1024 * 1024;

const expandedStorageKeys: Record<string, string> = {
  chatLibraryPanel: "localcortex_simple_chat_library_open",
  asrLibraryPanel: "localcortex_simple_asr_library_open",
  ttsLibraryPanel: "localcortex_simple_tts_library_open",
  asrPipelineSettingsBody: "localcortex_simple_asr_pipeline_settings_open",
};
export function SettingsDialog({
  open,
  onClose,
  profileId,
  sessionId,
  onProfilesChanged,
  onModelsChanged,
  onModelSettingsChanged,
  onProfileSelect,
  onModelSelect,
  selectedModel,
  initialTab,
}: SettingsDialogProps) {
  const panelRef = useRef<HTMLElement>(null);
  useDialogKeyboard(panelRef, open, onClose);
  const [tab, setTab] = useState(() => {
    try {
      const saved = localStorage.getItem("localcortex_simple_settings_tab");
      return tabs.some(([key]) => key === saved) ? saved! : "profile";
    } catch {
      return "profile";
    }
  });
  useEffect(() => {
    if (open && initialTab && tabs.some(([key]) => key === initialTab)) setTab(initialTab);
  }, [open, initialTab]);
  useEffect(() => {
    try {
      localStorage.setItem("localcortex_simple_settings_tab", tab);
    } catch {
      /* Browser storage can be disabled. */
    }
  }, [tab]);
  const [managedProfile, setManagedProfile] = useState<number | null>(profileId);
  const [values, setValues] = useState<FieldValues>({
    ...defaults,
    llmModelSelect: selectedModel || "",
  });
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      Object.entries(expandedStorageKeys).map(([key, storage]) => [
        key,
        readStored(storage) === "1",
      ]),
    ),
  );
  useEffect(() => {
    for (const [key, storage] of Object.entries(expandedStorageKeys))
      writeStored(storage, expanded[key] ? "1" : "");
  }, [expanded]);
  const [text, setText] = useState<Record<string, string>>({});
  const [pipeline, setPipeline] = useState(initialPipeline);
  const [modelOverrides, setModelOverrides] = useState<Record<string, unknown>>({});
  const [loadedModelScope, setLoadedModelScope] = useState("");
  const [loadedPipelineProfile, setLoadedPipelineProfile] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const operationRunning = useRef(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );
  const [status, setStatus] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [exportModels, setExportModels] = useState<ExportModel[] | null>(null);
  const [exportSize, setExportSize] = useState(0);
  const runtimeController = useRef<AbortController | null>(null);
  useEffect(() => () => runtimeController.current?.abort(), []);
  const [exportSelected, setExportSelected] = useState<string[]>([]);
  const transferView = useRef({ open, revision: 0 });
  if (transferView.current.open !== open)
    transferView.current = { open, revision: transferView.current.revision + 1 };
  useEffect(() => {
    transferView.current.open = open;
    return () => {
      transferView.current = { open: false, revision: transferView.current.revision + 1 };
    };
  }, []);
  const {
    profiles,
    profilesView,
    inventory,
    extraDownloads,
    acceptedDownloads,
    setAcceptedDownloads,
    inventoryError,
    setInventoryError,
    asrModels,
    ttsModels,
    voices,
    ttsVoicesView,
    loadProfiles,
    loadModels,
    loadAsr,
    loadTts,
  } = useSettingsInventory(transferView, onModelsChanged);
  const importInput = useRef<HTMLInputElement>(null);
  const id = managedProfile;
  const model = String(values.llmModelSelect || "");
  const { profileDraft, modelDraft, pipelineDraft, profileScope, modelScope, pipelineScope } =
    useSettingsDrafts({
      viewRevision: transferView.current.revision,
      profileId: id,
      model,
      creatingProfile: Boolean(expanded.profileNameField),
    });
  const profilesReady = profilesView === transferView.current.revision;
  const selectedCatalogModel = [
    ...(inventory.catalog || inventory.recommended || []),
    ...(inventory.utility || []),
    ...(inventory.installed || []),
  ].find((item) => (item.name || modelId(item)) === model);
  const rawThinking =
    model === "__auto_router__"
      ? { values: [true, false], default: null }
      : selectedCatalogModel?.thinking || selectedCatalogModel?.runtime?.thinking;
  const thinking =
    rawThinking &&
    Array.isArray(rawThinking.values) &&
    rawThinking.values.some((value) => value !== false)
      ? rawThinking
      : null;

  const patch = (next: FieldValues) => setValues((current) => ({ ...current, ...next }));
  const putText = (key: string, value: string) =>
    setText((current) => ({ ...current, [key]: value }));
  const { transferId, setTransferId, cancelExport } = useModelExportTask(open, putText);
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
  // Inventory loading is owned by useSettingsInventory.
  const loadCache = useCallback(
    async (signal?: AbortSignal) => {
      if (!id) return;
      const result = await request<{
        total_bytes?: number;
        count?: number;
        total_count?: number;
        attachment_count?: number;
      }>(`/chat/attachments/cache?profile_id=${id}`, { signal });
      if (signal?.aborted) return;
      putText(
        "visionCacheSummary",
        `${result.attachment_count ?? result.total_count ?? result.count ?? 0} файлов · ${((result.total_bytes || 0) / mb).toFixed(1)} MB`,
      );
    },
    [id],
  );
  useEffect(() => {
    if (!open) setPreviewUrl(null);
    if (open) {
      setManagedProfile(profileId);
      setExpanded((current) => ({ ...current, profileNameField: false }));
      setStatus("");
    }
  }, [open, profileId]);
  useEffect(() => {
    if (selectedModel !== undefined) patch({ llmModelSelect: selectedModel });
  }, [selectedModel]);
  useEffect(() => {
    if (!open) return;
    let active = true;
    void Promise.allSettled([loadProfiles(), loadModels(), loadAsr(), loadTts()]).then(
      (results) => {
        if (!active) return;
        const sources = ["Профили", "Модели LLM", "Модели ASR", "Голоса TTS"];
        const errors = results.flatMap((result, index) =>
          result.status === "rejected" ? [`${sources[index]}: ${errorMessage(result.reason)}`] : [],
        );
        if (errors.length) setStatus(errors.join("; "));
      },
    );
    return () => {
      active = false;
    };
  }, [open, loadProfiles, loadModels, loadAsr, loadTts]);
  useEffect(() => {
    if (!open || !profilesReady || expanded.profileNameField) return;
    const profile = profiles.find((item) => item.id === id);
    if (!profile) return;
    const settings = profile.preferences?.settings || {};
    const visionValues = valuesFrom(visionFields, settings);
    for (const [field, divisor] of [
      ["visionMaxFileMbInput", mb],
      ["visionMaxTotalMbInput", mb],
      ["visionMaxMegapixelsInput", 1_000_000],
    ] as const)
      if (visionValues[field] !== undefined)
        visionValues[field] = Number(visionValues[field]) / divisor;
    patch(
      profileDraft.hydrate(profileScope, {
        ...profileDefaults,
        ...valuesFrom(profileFields, settings),
        ...visionValues,
        ...valuesFrom(asrFields, profile.preferences?.asr || {}),
        ...valuesFrom(ttsFields, profile.preferences?.tts || {}),
        ...Object.fromEntries(
          Object.entries(keepAliveValues(settings)).filter(
            ([field]) => !field.startsWith("ollamaKeepAlive"),
          ),
        ),
        profileManagementSelect: String(profile.id),
        profileNameInput: profile.name,
        profileDescriptionInput: profile.description || "",
        profileSystemPromptInput: String(
          profile.preferences?.chat?.system_prompt || profile.system_prompt || "",
        ),
      }),
    );
    putText("activeProfileSummary", profile.name);
    putText("asrPipelineSettingsSummary", profile.name);
  }, [open, profilesReady, profiles, id, expanded.profileNameField, profileScope, profileDraft]);
  useEffect(() => {
    setLoadedModelScope("");
    if (!open || !id || !model) return;
    const controller = new AbortController();
    void request<ModelSettings>(
      `/model_settings?profile_id=${id}&model_name=${encodeURIComponent(model)}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (controller.signal.aborted) return;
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
    if (!open || !id || tab !== "vision") return;
    const controller = new AbortController();
    void loadCache(controller.signal).catch((error: unknown) => {
      if (!controller.signal.aborted) setStatus(errorMessage(error));
    });
    return () => controller.abort();
  }, [open, id, tab, loadCache]);
  useEffect(() => {
    setLoadedPipelineProfile(null);
    if (!open || !id || tab !== "asr") return;
    const controller = new AbortController();
    void request<ModelSettings>(`/model_settings?profile_id=${id}&model_name=__asr_pipeline__`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        applyPipelineSettings(data, pipelineScope);
        setLoadedPipelineProfile(id);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setStatus(errorMessage(error));
      });
    return () => controller.abort();
  }, [open, id, tab, pipelineScope, pipelineDraft]);
  // Export observation is owned by useModelExportTask.
  const downloads = mergeDownloads(
    [
      ...(inventory.downloads || []).map((item) => ({ ...item, source: "chat" })),
      ...extraDownloads.asr,
      ...extraDownloads.tts,
    ],
    acceptedDownloads,
  );
  const activeDownloads = downloads.some(downloadActive);
  const hasInventoryError = Boolean(inventoryError);
  useEffect(() => {
    if (!activeDownloads && !hasInventoryError) return;
    let active = true;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const results = await Promise.allSettled([loadModels(), loadAsr(), loadTts()]);
      if (!active) return;
      const errors = results.filter(
        (result): result is PromiseRejectedResult => result.status === "rejected",
      );
      setInventoryError(errors.map((result) => errorMessage(result.reason)).join("; "));
      failures = errors.length ? failures + 1 : 0;
      timer = setTimeout(
        () => void poll(),
        failures ? Math.min(30000, 2500 * 2 ** failures) : 2500,
      );
    };
    timer = setTimeout(() => void poll(), 2500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeDownloads, hasInventoryError, loadModels, loadAsr, loadTts]);
  useEffect(() => {
    if (!open || tab !== "system") return;
    const controller = new AbortController();
    void request<{ file_count: number; total_size: number }>("/model-transfer/uploads", {
      signal: controller.signal,
    })
      .then((data) =>
        putText(
          "modelTransferUploadsSummary",
          `${data.file_count} архивов · ${(data.total_size / mb).toFixed(1)} MB`,
        ),
      )
      .catch((error: unknown) => {
        if (!controller.signal.aborted) putText("modelTransferUploadsSummary", errorMessage(error));
      });
    if (cachedAdminToken())
      void privilegedRequest<{ paths?: { base?: string } }>(
        "/storage/paths",
        { signal: controller.signal },
        { interactive: false, retry: false },
      )
        .then((data) => patch({ modelsDirInput: data.paths?.base || "" }))
        .catch(() => {});
    try {
      const stored = Number(localStorage.getItem("localcortex.knowledgeSearchWaitSeconds") || 30);
      patch({
        knowledgeSearchWaitSeconds:
          Number.isInteger(stored) && stored >= 1 && stored <= 86400 ? stored : 30,
      });
    } catch {
      patch({ knowledgeSearchWaitSeconds: 30 });
    }
    return () => controller.abort();
  }, [open, tab]);
  const run = async (operation: () => Promise<void | string>) => {
    if (operationRunning.current) return;
    operationRunning.current = true;
    const revision = transferView.current.revision;
    const currentView = () =>
      transferView.current.open && transferView.current.revision === revision;
    setBusy(true);
    setStatus("Выполняется…");
    try {
      const message = await operation();
      if (currentView()) setStatus(message || "Готово.");
    } catch (error) {
      if (currentView()) setStatus(errorMessage(error));
    } finally {
      operationRunning.current = false;
      setBusy(false);
    }
  };
  const savePreferences = useProfilePreferencesSave({
    profileId: id,
    draft: profileDraft,
    scope: profileScope,
    loadProfiles,
    onProfilesChanged,
  });
  const selectModel = (next: string) => {
    setStatus("");
    patch({ llmModelSelect: next });
    onModelSelect?.(next);
  };
  const onChange = (field: string, rawValue: FieldValue) => {
    if (field === "profileManagementSelect" && rawValue === "__create__") {
      setExpanded((current) => ({ ...current, profileNameField: true }));
      patch({
        profileManagementSelect: "__create__",
        profileNameInput: "",
        profileDescriptionInput: "",
        profileSystemPromptInput: "",
      });
      putText("activeProfileSummary", "Создание нового профиля");
      setStatus("");
      return;
    }
    const value = numericFields.has(field) && rawValue !== "" ? Number(rawValue) : rawValue;
    if (
      field === "asrFullAnalysisEnabledToggle" &&
      value &&
      !window.confirm(
        "Полный ASR-анализ запускает все стадии pipeline и может заметно нагружать CPU/GPU. Включить?",
      )
    )
      return;
    patch({ [field]: value });
    if (field !== "llmModelSelect" && field !== "profileManagementSelect")
      (field === "asrPipelineThinkSelect"
        ? pipelineDraft
        : field in modelFields || field.startsWith("ollamaKeepAlive")
          ? modelDraft
          : profileDraft
      ).edit(field);
    if (field === "profileManagementSelect") {
      setManagedProfile(Number(value) || null);
      setExpanded((current) => ({ ...current, profileNameField: false }));
      onProfileSelect?.(Number(value));
      setStatus("");
    }
    if (field === "knowledgeSearchWaitSeconds") {
      const n = Number(value);
      if (Number.isInteger(n) && n >= 1 && n <= 86400) {
        try {
          localStorage.setItem("localcortex.knowledgeSearchWaitSeconds", String(n));
        } catch {
          /* Browser storage can be disabled. */
        }
      }
    }
    if (field === "llmModelSelect") selectModel(String(value));
    const preferenceMap =
      field in asrFields
        ? (["asr", asrFields] as const)
        : field in ttsFields
          ? (["tts", ttsFields] as const)
          : (["settings", profileFields] as const);
    if (
      ["whisperModelSelect", "promptPresetSelect", "asrDiagnosticsEnabledToggle"].includes(field) ||
      field in ttsFields ||
      [
        "streamingEnabledToggle",
        "chatConsoleDiagnosticsToggle",
        "showRouterThinkingToggle",
        "asrFullAnalysisEnabledToggle",
      ].includes(field)
    )
      void run(() => savePreferences({ [preferenceMap[0]]: { [preferenceMap[1][field]]: value } }));
  };
  const refreshInventory = loadModels;
  const performModelAction = async (
    kind: "chat" | "vision" | "asr" | "tts",
    action: "download" | "update" | "delete",
    target: string,
  ) => {
    const source = kind === "vision" ? "chat" : kind;
    if (
      downloads.some(
        (item) => item.source === source && downloadTarget(item) === target && downloadActive(item),
      )
    )
      throw new Error(
        "Для этой модели уже выполняется загрузка. Дождитесь завершения или отмените её, если отмена доступна.",
      );
    if (action === "delete" && !window.confirm(`Удалить модель «${target}»?`))
      return "Удаление отменено.";
    if (
      source === "chat" &&
      action !== "delete" &&
      !window.confirm(
        `${action === "update" ? "Обновить" : "Загрузить"} модель «${target}» через Ollama?`,
      )
    )
      return "Загрузка отменена.";
    const encoded = encodeURIComponent(target);
    const endpoint =
      kind === "asr"
        ? action === "delete"
          ? `/whisper/models/${encoded}`
          : "/whisper/models/prepare"
        : kind === "tts"
          ? action === "delete"
            ? `/tts/voice-library/${encoded}`
            : "/tts/voice-library/download"
          : action === "delete"
            ? `/models/${encoded}`
            : "/models/pull";
    const refresh = kind === "asr" ? loadAsr : kind === "tts" ? loadTts : loadModels;
    let result: Download;
    try {
      result = await request<Download>(endpoint, {
        method: action === "delete" ? "DELETE" : "POST",
        body:
          action === "delete"
            ? undefined
            : kind === "tts"
              ? { voice_key: target, force: action === "update" }
              : { model: target, ...(kind === "asr" ? { force: action === "update" } : {}) },
      });
    } catch (error) {
      // A lost response does not imply the server rejected the mutation.
      void refresh().catch((refreshError) => setInventoryError(errorMessage(refreshError)));
      throw error;
    }
    if (action === "delete") {
      try {
        await refresh();
      } catch (error) {
        setInventoryError(errorMessage(error));
        throw error;
      }
      return;
    }
    if (!result.task_id && !result.id) {
      void refresh().catch((error) => setInventoryError(errorMessage(error)));
      throw new Error("Сервер не вернул идентификатор загрузки. Обновите список моделей.");
    }
    const accepted: Download = {
      ...result,
      source,
      ...(kind === "tts" ? { voice_key: target } : { model: target }),
      state: result.state || result.status || "pending",
      created_at: result.created_at || Date.now(),
    };
    setAcceptedDownloads((current) => [
      ...current.filter((item) => downloadKey(item) !== downloadKey(accepted)),
      accepted,
    ]);
    void refresh().catch((error) => setInventoryError(errorMessage(error)));
    return "Задача загрузки принята.";
  };
  const modelAction = (
    kind: "chat" | "vision" | "asr" | "tts",
    action: "download" | "update" | "delete",
    target: string,
  ) => void run(() => performModelAction(kind, action, target));
  const onAction = (action: string) => {
    const toggles: Record<string, string> = {
      chatLibraryToggle: "chatLibraryPanel",
      asrLibraryToggle: "asrLibraryPanel",
      ttsLibraryToggle: "ttsLibraryPanel",
      asrPipelineSettingsToggleButton: "asrPipelineSettingsBody",
    };
    if (toggles[action]) {
      setExpanded((current) => ({ ...current, [toggles[action]]: !current[toggles[action]] }));
      return;
    }
    if (
      (action === "createProfileButton" && !expanded.profileNameField) ||
      (["saveProfileSystemPromptButton", "deleteProfileButton"].includes(action) &&
        expanded.profileNameField)
    ) {
      return;
    }
    if (action === "resetDatabaseButton") {
      setResetOpen(true);
      return;
    }
    if (action === "importModelsButton") {
      if (transferId) {
        setStatus("Дождитесь завершения экспорта или отмените его.");
        return;
      }
      importInput.current?.click();
      return;
    }
    void run(async () => {
      if (!profilesReady)
        throw new Error("Дождитесь загрузки профилей. При ошибке откройте настройки снова.");
      if (["saveModelSettingsButton", "resetModelSettingsButton"].includes(action)) {
        if (!id || !model) throw new Error("Выберите профиль и модель.");
        if (loadedModelScope !== `${id}:${model}`)
          throw new Error(
            "Дождитесь загрузки настроек выбранной модели. При ошибке откройте настройки снова.",
          );
      }
      if (["saveAsrPipelineSettingsButton", "resetAsrPipelineSettingsButton"].includes(action)) {
        if (!id) throw new Error("Выберите профиль.");
        if (loadedPipelineProfile !== id)
          throw new Error(
            "Дождитесь загрузки настроек ASR pipeline. При ошибке откройте вкладку снова.",
          );
      }
      switch (action) {
        case "saveAsrPreferencesButton":
          await savePreferences({ asr: fieldPatch(asrFields, values) });
          break;
        case "saveTtsPreferencesButton":
          if (
            ttsVoicesView !== transferView.current.revision ||
            (values.ttsVoiceSelect &&
              !voices.some(
                (item) => modelId(item) === values.ttsVoiceSelect && item.available !== false,
              ))
          )
            throw new Error("Выберите доступный локальный голос или обновите список голосов.");
          await savePreferences({ tts: fieldPatch(ttsFields, values) });
          break;
        case "createProfileButton": {
          const name = String(values.profileNameInput || "").trim();
          if (!name) throw new Error("Введите название профиля.");
          const profile = await request<SettingsProfile>("/profiles", {
            method: "POST",
            body: {
              name,
              description: values.profileDescriptionInput || null,
              system_prompt: values.profileSystemPromptInput || null,
            },
          });
          setManagedProfile(profile.id);
          setExpanded((current) => ({ ...current, profileNameField: false }));
          await loadProfiles();
          onProfilesChanged();
          onProfileSelect?.(profile.id);
          break;
        }
        case "saveProfileSystemPromptButton":
          if (!id) throw new Error("Выберите профиль.");
          await request(`/profiles/${id}`, {
            method: "PATCH",
            body: {
              description: values.profileDescriptionInput || null,
              system_prompt: values.profileSystemPromptInput || "",
            },
          });
          profileDraft.accept(profileScope, [
            "profileDescriptionInput",
            "profileSystemPromptInput",
          ]);
          await loadProfiles();
          onProfilesChanged();
          break;
        case "deleteProfileButton":
          if (id && window.confirm("Удалить профиль и все его данные?")) {
            await request(`/profiles/${id}`, { method: "DELETE" });
            setManagedProfile(null);
            await loadProfiles();
            onProfilesChanged();
          }
          break;
        case "refreshModelsButton":
        case "refreshVisionButton":
          await refreshInventory();
          break;
        case "refreshAsrModelsButton":
          await loadAsr();
          break;
        case "refreshTtsVoicesButton":
          await loadTts();
          break;
        case "refreshTtsLibraryButton":
          await loadTts(true);
          break;
        case "downloadModelButton": {
          const parsed = parseOllamaInstallInput(String(values.downloadModelInput || ""));
          const message = await performModelAction("chat", "download", parsed.model);
          return parsed.ignoredRun && message === "Задача загрузки принята."
            ? "Команда run проигнорирована. Задача загрузки принята; модель не запускается автоматически."
            : message;
        }
        case "deleteModelButton":
          if (model) await performModelAction("chat", "delete", model);
          break;
        case "saveModelSettingsButton": {
          if (
            Number(values.maxResidentTargetModelsSelect) >= 4 &&
            !window.confirm(
              "Высокий лимит resident-моделей может потребовать много RAM/GPU. Сохранить?",
            )
          )
            return;
          const { saved, keepAlive: ka } = await saveModelSettings(
            id,
            model,
            values,
            modelOverrides,
            Boolean(thinking),
          );
          if (modelDraft.matches(modelScope)) {
            modelDraft.accept(modelScope, [
              ...Object.keys(modelFields),
              "ollamaKeepAliveInput",
              "ollamaKeepAliveUnitSelect",
            ]);
            setModelOverrides(saved.overrides || {});
            patch(modelDraft.hydrate(modelScope, modelFormValues(saved)));
          }
          onModelSettingsChanged?.();
          const { ollama_keep_alive: _keepAlive, ...residency } = ka;
          void _keepAlive;
          await savePreferences({
            settings: { ...fieldPatch(profileFields, values), ...residency },
          });
          break;
        }
        case "resetModelSettingsButton":
          if (id && model) {
            const reset = await resetModelSettings(id, model);
            if (modelDraft.matches(modelScope)) {
              modelDraft.accept(modelScope, [
                ...Object.keys(modelFields),
                "ollamaKeepAliveInput",
                "ollamaKeepAliveUnitSelect",
              ]);
              setModelOverrides(reset.overrides || {});
              patch(modelDraft.hydrate(modelScope, modelFormValues(reset)));
            }
            onModelSettingsChanged?.();
            await savePreferences({
              settings: {
                mem_turns: reset.defaults?.mem_turns ?? 6,
                streaming_enabled: reset.defaults?.streaming_enabled !== false,
                max_resident_target_models: 1,
                allow_light_with_heavy: false,
                single_large_target_model: true,
                preload_model_on_manual_select: false,
                auto_target_keep_alive: "4m",
                manual_keep_alive: "5m",
                code_model_keep_alive: "2m",
                heavy_model_keep_alive: "60s",
                router_keep_alive: "2m",
                show_router_thinking_toggle: false,
              },
            });
          }
          break;
        case "saveAsrPipelineSettingsButton": {
          const saved = await savePipelineSettings(
            id,
            values.asrPipelineThinkSelect,
            pipeline,
            stages,
          );
          applyPipelineSettings(saved, pipelineScope, true);
          break;
        }
        case "resetAsrPipelineSettingsButton":
          if (id) {
            const reset = await resetModelSettings(id, "__asr_pipeline__");
            applyPipelineSettings(reset, pipelineScope, true);
          }
          break;
        case "saveVisionSettingsButton":
        case "resetVisionSettingsButton": {
          const input = action === "resetVisionSettingsButton" ? defaults : values;
          const settings = fieldPatch(visionFields, input);
          settings.chat_image_max_file_bytes = Number(input.visionMaxFileMbInput) * mb;
          settings.chat_image_max_total_bytes = Number(input.visionMaxTotalMbInput) * mb;
          settings.chat_image_max_pixels = Number(input.visionMaxMegapixelsInput) * 1_000_000;
          await savePreferences({ settings });
          break;
        }
        case "refreshVisionCacheButton":
          await loadCache();
          break;
        case "cleanupVisionOrphansButton":
        case "cleanupVisionCacheButton":
          if (id && window.confirm("Удалить кэш изображений?")) {
            await request("/chat/attachments/cleanup", {
              method: "POST",
              body: {
                profile_id: id,
                scope: action === "cleanupVisionOrphansButton" ? "orphans" : "profile",
                temporary_ttl_seconds: 86400,
              },
            });
            await loadCache();
          }
          break;
        case "applyModelsDirButton":
        case "moveModelsDirButton":
          if (!values.modelsDirInput) throw new Error("Укажите путь к моделям.");
          await privilegedRequest("/storage/paths", {
            method: "POST",
            body: {
              models_dir: values.modelsDirInput,
              move_existing: action === "moveModelsDirButton",
            },
          });
          break;
        case "cleanupDatabaseButton":
          if (window.confirm("Очистить осиротевшие записи БД и временные артефакты?")) {
            await privilegedRequest("/database/cleanup", {
              method: "POST",
              body: { vacuum: true },
            });
            onProfilesChanged();
          }
          break;
        case "restartBackendButton":
        case "shutdownButton": {
          const restart = action === "restartBackendButton";
          if (
            !window.confirm(
              restart
                ? "Перезапустить backend? Текущие генерации, транскрибации и TTS-задачи будут остановлены. Страница попробует восстановить соединение автоматически."
                : "Завершить приложение? Текущие задачи будут остановлены.",
            )
          )
            return;
          putText("appRuntimeStatus", restart ? "Перезапуск backend…" : "Остановка приложения…");
          try {
            await privilegedRequest(
              restart ? "/runtime/restart" : "/runtime/shutdown",
              { method: "POST", body: {} },
              { retry: false },
            );
          } catch (error) {
            if (!expectedShutdownError(error)) throw error;
          }
          if (restart) {
            runtimeController.current?.abort();
            const controller = new AbortController();
            runtimeController.current = controller;
            const restored = await waitForBackendRestart(controller.signal);
            if (!restored) {
              putText(
                "appRuntimeStatus",
                "Backend не ответил после перезапуска. Обновите страницу или запустите приложение повторно.",
              );
              throw new Error("Соединение с backend пока не восстановлено.");
            }
            putText("appRuntimeStatus", "Backend перезапущен.");
            await Promise.allSettled([loadProfiles(), loadModels(), loadAsr(), loadTts()]);
            onProfilesChanged();
            onModelsChanged();
          } else putText("appRuntimeStatus", "Приложение остановлено.");
          break;
        }
        case "cleanupModelTransferUploadsButton":
          if (window.confirm("Удалить временные загруженные архивы моделей?"))
            await request("/model-transfer/uploads", { method: "DELETE" });
          break;
        case "exportModelsButton": {
          if (transferId) throw new Error("Дождитесь завершения экспорта или отмените его.");
          const data = await request<{ models?: ExportModel[]; total_unique_size?: number }>(
            "/model-transfer/export-preview",
          );
          setExportSize(data.total_unique_size || 0);
          setExportModels(data.models || []);
          setExportSelected(
            (data.models || []).filter((item) => item.selectable).map((item) => item.id),
          );
          break;
        }
        case "cancelModelTransferButton":
          await cancelExport();
          break;
        default:
          throw new Error(`Действие ещё переносится: ${action}`);
      }
    });
  };
  const installed = (inventory.installed || []).map((item) => item.name || modelId(item));
  const normalizeCatalog = (items: LibraryModel[]) =>
    items.map((item) => ({
      ...item,
      id: item.name || modelId(item),
      name: item.name || modelId(item),
      thinking: item.thinking || undefined,
      runtime: item.runtime
        ? { ...item.runtime, thinking: item.runtime.thinking || undefined }
        : undefined,
    }));
  const selectableChatItems: LibraryModel[] = buildSelectableChatModels(
    normalizeCatalog(inventory.catalog || inventory.recommended || []),
    normalizeCatalog([...(inventory.utility || []), ...(inventory.vision_catalog || [])]),
    normalizeCatalog(inventory.installed || []),
  );
  const chatItems = [...(inventory.utility || []), ...selectableChatItems];
  const options = {
    profileManagementSelect: [
      { value: "__create__", label: "Создать новый профиль" },
      ...profiles.map((item) => ({ value: String(item.id), label: item.name })),
    ],
    llmModelSelect: [
      { value: "", label: "Выберите модель", disabled: true },
      { value: "__auto_router__", label: "Auto / Smart Router" },
      { value: "__local_calculator__", label: "Local Calculator" },
      ...selectableChatItems
        .filter((item) => installed.includes(modelId(item)))
        .map((item) => ({ value: modelId(item), label: item.title || item.name || modelId(item) })),
    ],
    visionModelSelect: [
      { value: "auto", label: "Auto — первая установленная" },
      ...(inventory.vision_catalog || []).map((item) => ({
        value: modelId(item),
        label: `${item.title || item.name || modelId(item)}${installed.includes(modelId(item)) ? "" : " — не установлена"}`,
      })),
    ],
    ollamaThinkSelect: [
      { value: "auto", label: "Auto — по умолчанию Ollama" },
      ...(thinking?.values || []).map((value) => ({
        value: value === true ? "on" : value === false ? "off" : String(value),
        label: value === true ? "Включено" : value === false ? "Выключено" : String(value),
      })),
    ],
    whisperModelSelect: asrModels.map((item) => ({
      value: modelId(item),
      label: `${item.title || modelId(item)}${item.ready === false || item.installed === false ? " — не готова" : ""}`,
    })),
    ttsVoiceSelect: [
      { value: "", label: voices.length ? "Выберите голос" : "Нет локальных голосов" },
      ...(values.ttsVoiceSelect && !voices.some((item) => modelId(item) === values.ttsVoiceSelect)
        ? [
            {
              value: String(values.ttsVoiceSelect),
              label: `${values.ttsVoiceSelect} — недоступен`,
              disabled: true,
            },
          ]
        : []),
      ...voices.map((item) => ({
        value: modelId(item),
        label: item.title || item.label || modelId(item),
        disabled: item.available === false,
      })),
    ],
  };
  const library = (
    kind: "chat" | "vision" | "asr" | "tts",
    items: LibraryModel[],
    selected: string,
  ) => (
    <ModelLibrary
      items={
        kind === "tts"
          ? items.map((item) => ({
              ...item,
              available:
                ttsVoicesView === transferView.current.revision &&
                (item.installed_voice_ids || []).some((id) =>
                  voices.some((voice) => modelId(voice) === id && voice.available !== false),
                ),
            }))
          : items
      }
      installed={kind === "chat" || kind === "vision" ? installed : []}
      selected={selected}
      busy={busy}
      pending={downloads
        .filter(
          (item) => item.source === (kind === "vision" ? "chat" : kind) && downloadActive(item),
        )
        .map(downloadTarget)}
      searchable={kind === "tts"}
      onSelect={(next) => {
        if (
          kind === "tts" &&
          (ttsVoicesView !== transferView.current.revision ||
            !voices.some((item) => modelId(item) === next && item.available !== false))
        ) {
          setStatus("Голос недоступен локально. Обновите список голосов.");
          return;
        }
        if (kind === "chat") selectModel(next);
        else
          onChange(
            kind === "vision"
              ? "visionModelSelect"
              : kind === "asr"
                ? "whisperModelSelect"
                : "ttsVoiceSelect",
            next,
          );
      }}
      onPreview={
        kind === "tts"
          ? (target) =>
              void run(async () => {
                const response = await fetch("/tts/voice-library/preview", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ voice_key: target }),
                });
                if (!response.ok) throw new Error(await response.text());
                setPreviewUrl(URL.createObjectURL(await response.blob()));
              })
          : undefined
      }
      onDownload={(target) => modelAction(kind, "download", target)}
      onUpdate={(target) => modelAction(kind, "update", target)}
      onDelete={(target) => modelAction(kind, "delete", target)}
    />
  );
  const renderDownloads = (source?: string, compact = false) => (
    <SettingsDownloads
      items={source ? downloads.filter((item) => item.source === source) : downloads}
      busy={busy}
      compact={compact}
      onCancel={(taskId) =>
        void run(async () => {
          await request(`/models/pull/${encodeURIComponent(taskId)}/cancel`, {
            method: "POST",
            body: {},
          });
          try {
            await refreshInventory();
          } catch (error) {
            setInventoryError(errorMessage(error));
            throw error;
          }
        })
      }
      onRetry={(item) =>
        modelAction(
          item.source === "asr" ? "asr" : item.source === "tts" ? "tts" : "chat",
          "download",
          downloadTarget(item),
        )
      }
    />
  );
  const panel: SettingsPanelProps = {
    values,
    options,
    expanded: {
      ...expanded,
      modelSettingsReady: loadedModelScope === `${id}:${model}`,
      selectedModelInstalled: installed.includes(model),
      asrPipelineSettingsReady: loadedPipelineProfile === id && id !== null,
      ttsVoicesReady: ttsVoicesView === transferView.current.revision && voices.length > 0,
      ollamaThinkField: Boolean(thinking),
      cancelModelTransferButton: Boolean(transferId),
      modelTransferActive: Boolean(transferId),
    },
    text: {
      ...text,
      modelSettingsSummary: `${profiles.find((item) => item.id === id)?.name || id || "Не выбран"} · ${model}`,
      visionRuntimeSummary: (inventory.vision_catalog || []).some((item) =>
        installed.includes(modelId(item)),
      )
        ? `Установлено Vision-моделей: ${(inventory.vision_catalog || []).filter((item) => installed.includes(modelId(item))).length}`
        : "Vision-модели не установлены. Выберите модель в каталоге и загрузите её.",
      chatLibraryMeta: `${installed.length} установлено`,
      asrLibraryMeta: `${asrModels.length} моделей`,
      ttsLibraryMeta: `${ttsModels.length} голосов`,
    },
    onChange,
    onAction,
    slots: {
      chatModelLibrary: library("chat", chatItems, model),
      visionModelLibrary: library(
        "vision",
        inventory.vision_catalog || [],
        String(values.visionModelSelect || ""),
      ),
      asrModelLibrary: library("asr", asrModels, String(values.whisperModelSelect || "")),
      ttsVoiceLibrary: library(
        "tts",
        ttsModels.filter((item) =>
          modelSearchText(item).includes(String(values.ttsVoiceSearchInput || "").toLowerCase()),
        ),
        String(values.ttsVoiceSelect || ""),
      ),
      downloadList: renderDownloads(),
      chatDownloads: renderDownloads("chat"),
      ollamaInstallerDownloads: renderDownloads("chat", true),
      asrDownloads: renderDownloads("asr"),
      ttsDownloads: renderDownloads("tts"),
      visionDownloads: renderDownloads("chat"),
      asrPipelineSettingsGrid: (
        <fieldset disabled={loadedPipelineProfile !== id || !id} className={fields.fieldset}>
          {stages.map(([key, label]) => {
            const stage = pipeline[key] || initialPipeline[key];
            const update = (change: Partial<PipelineStage>) => {
              Object.keys(change).forEach((field) => pipelineDraft.edit(`${key}.${field}`));
              setPipeline((current) => ({ ...current, [key]: { ...current[key], ...change } }));
            };
            return (
              <article
                data-pipeline-stage-row
                className={styles.pipeline_stage_row}
                key={key}
                data-asr-pipeline-stage={key}
              >
                <div className={styles.pipeline_stage_row__title}>
                  <strong>{label}</strong>
                  <span>{key}</span>
                </div>
                <label
                  className={[
                    fields["field"],
                    styles.pipelineField,
                    fields["field--checkbox"],
                  ].join(" ")}
                >
                  <Switch
                    checked={stage.enabled}
                    onChange={(event) => update({ enabled: event.target.checked })}
                  />
                  <span>Включён</span>
                </label>
                <p className={styles.pipeline_stage_row__recommendation}>
                  {stage.enabled ? (
                    <>
                      <strong>{initialPipeline[key].model}</strong> {pipelineRecommendations[key]}
                      {stage.model && !pipelineCatalog.includes(stage.model)
                        ? " Выбрана модель вне pipeline-каталога; рекомендуется заменить её."
                        : ""}
                    </>
                  ) : (
                    <strong>Стадия выключена.</strong>
                  )}
                </p>
                <label className={[fields["field"], styles.pipelineField].join(" ")}>
                  <span className={[fields["field__label"], styles.pipelineLabel].join(" ")}>
                    Модель
                  </span>
                  <Select
                    className={[fields["field__control"], styles.pipelineControl].join(" ")}
                    value={stage.model}
                    onChange={(event) => update({ model: event.target.value })}
                  >
                    <option value="">Рекомендованная модель</option>
                    {stage.model && !pipelineCatalog.includes(stage.model) && (
                      <option value={stage.model}>{stage.model} (вне pipeline-каталога)</option>
                    )}
                    {pipelineCatalog.map((name) => (
                      <option key={name} value={name}>
                        {name}
                        {name === initialPipeline[key].model ? " · реком." : ""}
                        {!installed.includes(name) ? " · не загружена" : ""}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className={[fields["field"], styles.pipelineField].join(" ")}>
                  <span className={[fields["field__label"], styles.pipelineLabel].join(" ")}>
                    Temperature
                  </span>
                  <input
                    type="number"
                    className={[fields["field__control"], styles.pipelineControl].join(" ")}
                    min="0"
                    max="2"
                    step="0.05"
                    disabled={!stage.enabled}
                    value={stage.temperature}
                    onChange={(event) => update({ temperature: Number(event.target.value) })}
                  />
                </label>
                <label className={[fields["field"], styles.pipelineField].join(" ")}>
                  <span className={[fields["field__label"], styles.pipelineLabel].join(" ")}>
                    Max tokens
                  </span>
                  <input
                    type="number"
                    className={[fields["field__control"], styles.pipelineControl].join(" ")}
                    min="1"
                    disabled={!stage.enabled}
                    value={stage.max_tokens}
                    onChange={(event) => update({ max_tokens: Number(event.target.value) })}
                  />
                </label>
              </article>
            );
          })}
        </fieldset>
      ),
    },
  };
  if (!open) return null;
  return (
    <WindowShell
      open={open}
      fullscreen
      backdropId="settingsBackdrop"
      panelRef={panelRef}
      title="Настройки"
      titleId="react-settings-title"
      eyebrow="Параметры"
      onClose={onClose}
    >
      <Tabs
        label="Разделы настроек"
        className={[settingsTabs["settings-tabs"]].join(" ")}
        idPrefix="react-settings-tab"
        value={tab}
        onChange={setTab}
        items={tabs.map(([id, label]) => ({ id, label, panelId: "react-settings-content" }))}
      />
      <div
        data-window-content
        className={[settingsPanel["settings-panel__content"]].join(" ")}
        role="tabpanel"
        id="react-settings-content"
        aria-labelledby={`react-settings-tab-${tab}`}
      >
        {previewUrl && <audio src={previewUrl} controls autoPlay />}
        <p className={[typography["inline-status"]].join(" ")} role="status" aria-live="polite">
          {status}
        </p>
        {inventoryError && (
          <p className={[typography["inline-status"]].join(" ")} role="alert">
            Не удалось обновить состояние моделей: {inventoryError}. Повторяем запрос.
          </p>
        )}
        <fieldset disabled={busy || !profilesReady} className={fields.fieldset}>
          {tab === "profile" && <ProfileSettings {...panel} />}{" "}
          {tab === "models" && <LlmSettings {...panel} />}{" "}
          {tab === "vision" && <VisionSettings {...panel} />}{" "}
          {tab === "asr" && <AsrSettings {...panel} />}{" "}
          {tab === "tts" && <TtsSettings {...panel} />}{" "}
          {tab === "system" && <SystemSettings {...panel} />}{" "}
          {tab === "plugins" && <PluginSettings profileId={id} sessionId={sessionId} />}{" "}
          {tab === "analytics" && <AnalyticsSettings profiles={profiles} />}
        </fieldset>
        <input
          ref={importInput}
          type="file"
          accept=".localcortex-models"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void run(async () => {
              const revision = transferView.current.revision;
              const currentView = () =>
                transferView.current.open && transferView.current.revision === revision;
              const form = new FormData();
              form.append("bundle", file, file.name);
              const result = await request<{
                upload_id: string;
                models?: unknown[];
                runtime_requirements?: string[];
                total_size?: number;
              }>("/model-transfer/import-inspect", { method: "POST", body: form });
              if (!currentView()) {
                await request(`/model-transfer/uploads/${encodeURIComponent(result.upload_id)}`, {
                  method: "DELETE",
                });
                return;
              }
              const requirements = runtimeRequirements(result.runtime_requirements || []);
              const notice = requirements
                ? ` На целевом устройстве потребуются локальные runtime: ${requirements}.`
                : "";
              putText(
                "modelTransferStatus",
                `Bundle исправен: ${result.models?.length || 0} моделей, ${formatBytes(result.total_size || 0)}.${notice}`,
              );
              if (
                !window.confirm(
                  `Импортировать ${result.models?.length || 0} моделей? Существующие отличающиеся файлы не будут заменены.${notice}`,
                )
              ) {
                await request(`/model-transfer/uploads/${encodeURIComponent(result.upload_id)}`, {
                  method: "DELETE",
                });
                return;
              }
              const applied = await request<{
                published_files?: number;
                skipped_files?: number;
                runtime_requirements?: string[];
              }>("/model-transfer/imports", {
                method: "POST",
                body: { upload_id: result.upload_id },
              });
              if (!currentView()) return;
              const importedRequirements = runtimeRequirements(applied.runtime_requirements || []);
              putText(
                "modelTransferStatus",
                `Импорт завершён: добавлено файлов ${applied.published_files || 0}, идентичных пропущено ${applied.skipped_files || 0}.${importedRequirements ? ` Проверьте локальные runtime: ${importedRequirements}.` : ""}`,
              );
              await refreshInventory();
              await loadAsr();
              await loadTts();
            });
          }}
        />
        {resetOpen && (
          <section
            className={[settingsCards["info-card"]].join(" ")}
            role="alertdialog"
            aria-labelledby="reset-database-title"
          >
            <h4 id="reset-database-title">Сбросить LocalCortex до заводского состояния?</h4>
            <p>
              Будут удалены все профили, чаты, транскрипты, RAG-файлы, вложения, история и аудио
              TTS, временные файлы и артефакты. Выберите, удалять ли скачанные модели.
            </p>
            <div className={[controls["button-row"]].join(" ")}>
              {[true, false].map((deleteModels) => (
                <button
                  className={[
                    controls["button"],
                    controls[deleteModels ? "button--danger" : "button--ghost"],
                  ].join(" ")}
                  type="button"
                  key={String(deleteModels)}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await privilegedRequest(
                        "/database/reset",
                        {
                          method: "POST",
                          body: {
                            confirm: "RESET_DATABASE",
                            vacuum: true,
                            delete_models: deleteModels,
                          },
                        },
                        { retry: false },
                      );
                      setResetOpen(false);
                      setManagedProfile(null);
                      await loadProfiles();
                      await loadModels();
                      onProfilesChanged();
                      onModelsChanged();
                    })
                  }
                >
                  {deleteModels ? "Удалить модели" : "Сохранить модели"}
                </button>
              ))}
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                type="button"
                disabled={busy}
                onClick={() => setResetOpen(false)}
              >
                Отмена
              </button>
            </div>
          </section>
        )}
        {exportModels && (
          <section className={[settingsCards["info-card"]].join(" ")}>
            <h4>Экспорт моделей</h4>
            <Checkbox
              disabled={busy || !exportModels.some((item) => item.selectable)}
              checked={
                exportModels.some((item) => item.selectable) &&
                exportSelected.length === exportModels.filter((item) => item.selectable).length
              }
              ref={(element) => {
                if (element)
                  element.indeterminate =
                    exportSelected.length > 0 &&
                    exportSelected.length < exportModels.filter((item) => item.selectable).length;
              }}
              onChange={(event) =>
                setExportSelected(
                  event.target.checked
                    ? exportModels.filter((item) => item.selectable).map((item) => item.id)
                    : [],
                )
              }
              label="Выбрать все готовые модели"
            />
            <p className={[typography["subtle"]].join(" ")}>
              Выбрано {exportSelected.length} из{" "}
              {exportModels.filter((item) => item.selectable).length}
              {exportSize ? ` · весь набор ${formatBytes(exportSize)}` : ""}
            </p>
            {exportModels.map((item) => (
              <Checkbox
                key={item.id}
                disabled={!item.selectable || busy}
                checked={exportSelected.includes(item.id)}
                onChange={(event) =>
                  setExportSelected((current) =>
                    event.target.checked
                      ? [...current, item.id]
                      : current.filter((value) => value !== item.id),
                  )
                }
                label={
                  <>
                    {item.title || item.model_id || item.name || item.id}
                    {item.family ? ` · ${item.family}` : ""}
                    {item.size ? ` · ${formatBytes(item.size)}` : ""}
                    {item.reason ? ` · ${item.reason}` : ""}
                  </>
                }
              />
            ))}
            <div className={[controls["button-row"]].join(" ")}>
              <button
                className={[controls["button"], controls["button--primary"]].join(" ")}
                disabled={busy || Boolean(transferId) || !exportSelected.length}
                onClick={() =>
                  void run(async () => {
                    const task = await request<TransferTask>("/model-transfer/exports", {
                      method: "POST",
                      body: { models: exportSelected },
                    });
                    setTransferId(task.task_id || null);
                    setExportModels(null);
                  })
                }
              >
                Создать архив
              </button>
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                onClick={() => setExportModels(null)}
              >
                Отмена
              </button>
            </div>
          </section>
        )}
      </div>
    </WindowShell>
  );
}
