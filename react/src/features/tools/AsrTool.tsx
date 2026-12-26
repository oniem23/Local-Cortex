import { Tabs, TabPanel } from "../../components/Tabs";
import { Button } from "../../components/Button";
import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import studio from "./Studio.module.css";
import fields from "../../components/Fields.module.css";
import { SidebarPanel } from "../../components/SidebarPanel";
import { readStored, writeStored, storageKeys } from "../../shared/storage";
import { classifyDrop } from "../chat/fileDrop";
import { FilePicker } from "../../components/FilePicker";
import { Select } from "../../components/Select";
import { useEffect, useId, useRef, useState } from "react";
import { request } from "../../shared/api";
import { copyText } from "../../shared/clipboard";
import { errorMessage, type TextToolProps, type ToolPreferences } from "./types";
import { delay } from "./poll";
import { VoiceRecorder } from "./VoiceRecorder";
import { formatAsrStructured } from "./asrFormat";
import { AsrHistory } from "./AsrHistory";
import { HighlightedText } from "./HighlightedText";
export interface ToolTranscript {
  id: number;
  name: string;
  content: string;
  session_id?: string;
  summary?: string;
  language?: string;
  created_at?: string;
  updated_at?: string;
  labels?: { file_name?: string };
}
type Transcript = ToolTranscript;
interface Task {
  id: string;
  state: string;
  message?: string;
  result?: { text?: string; transcript_id?: number };
}
interface PipelineRun {
  id: number;
  cleaned_transcript?: string;
  summary?: string;
  structured_json?: unknown;
  warnings?: string[];
  stage_timings?: Record<string, { elapsed_ms?: number; model?: string; skipped?: boolean }>;
  speaker_mapping?: { segment_id: number; speaker: string; text?: string; confidence?: number }[];
}
export function AsrTool({
  profileId,
  sessionId,
  onTextReady,
  onSendText,
  onContextSaved,
  preferences,
  onPreferencesChanged,
  initialFile,
  onFileConsumed,
  fullAnalysisEnabled = false,
  inventoryRevision = 0,
  visible = true,
}: TextToolProps & {
  profileId: number | null;
  sessionId: string | null;
  visible?: boolean;
  onContextSaved?: (transcript: ToolTranscript) => void;
  preferences?: ToolPreferences["asr"];
  onPreferencesChanged?: () => void;
  initialFile?: File;
  onFileConsumed?: () => void;
  fullAnalysisEnabled?: boolean;
  inventoryRevision?: number;
}) {
  const [text, setText] = useState(""),
    [name, setName] = useState("Новая транскрибация"),
    [model, setModel] = useState(preferences?.studio_model || "large-v3-turbo"),
    [language, setLanguage] = useState("auto");
  const [status, setStatus] = useState("Выберите аудио или видео."),
    [busy, setBusy] = useState(false),
    [history, setHistory] = useState<Transcript[]>([]),
    [selected, setSelected] = useState<Transcript | null>(null);
  const [summary, setSummary] = useState("");
  const [models, setModels] = useState<string[]>(["large-v3-turbo"]);
  const [modelReadiness, setModelReadiness] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [promptPreset, setPromptPreset] = useState(preferences?.prompt_preset || "ru");
  const [beamSize, setBeamSize] = useState(preferences?.beam_size ?? 5);
  const [threads, setThreads] = useState(preferences?.threads ?? 4);
  const [pipeline, setPipeline] = useState<PipelineRun | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const tabsId = useId();
  const [activeTab, setActiveTab] = useState<"text" | "summary" | "tasks" | "roles">("text");
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
  useEffect(() => {
    if (visible) setHistoryCollapsed(false);
  }, [visible]);
  useEffect(
    () => writeStored(storageKeys.asrHistoryCollapsed, historyCollapsed ? "1" : ""),
    [historyCollapsed],
  );
  const [activity, setActivity] = useState<"transcribe" | "analysis" | null>(null);
  const [textSearch, setTextSearch] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"summary" | "smart_summary" | "full">(() => {
    const saved = readStored(storageKeys.asrAnalysisMode);
    return saved === "summary" || (saved === "full" && fullAnalysisEnabled)
      ? saved
      : "smart_summary";
  });
  useEffect(() => {
    if (!fullAnalysisEnabled && analysisMode === "full") setAnalysisMode("smart_summary");
  }, [fullAnalysisEnabled, analysisMode]);
  useEffect(() => writeStored(storageKeys.asrAnalysisMode, analysisMode), [analysisMode]);
  const lastFile = useRef<File | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [analysisLanguage, setAnalysisLanguage] = useState(
    preferences?.analysis_language || "auto",
  );
  useEffect(() => {
    if (!sourceFile) {
      setSourceUrl("");
      return;
    }
    const url = URL.createObjectURL(sourceFile);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [sourceFile]);
  const consumedRef = useRef(onFileConsumed);
  consumedRef.current = onFileConsumed;
  const editor = useRef<HTMLTextAreaElement>(null);
  const taskOutput = formatAsrStructured(pipeline?.structured_json, true);
  const roleOutput =
    pipeline?.speaker_mapping
      ?.map(
        (item) =>
          `#${item.segment_id}: ${overrides[String(item.segment_id)] || item.speaker}\n${item.text || ""}`,
      )
      .join("\n\n") || "";
  const summaryOutput = summary || formatAsrStructured(pipeline?.structured_json);
  const selectedOutput =
    activeTab === "text"
      ? text
      : activeTab === "tasks"
        ? taskOutput
        : activeTab === "roles"
          ? roleOutput
          : summaryOutput;
  const controller = useRef<AbortController | null>(null),
    taskId = useRef<string | null>(null);
  const selectionVersion = useRef(0);
  const scoped = (item: Transcript, suffix = "") =>
    `/transcripts/${item.id}${suffix}?${new URLSearchParams({ profile_id: String(profileId), ...(item.session_id ? { session_id: item.session_id } : {}) })}`;
  useEffect(() => {
    setModel(preferences?.studio_model || "large-v3-turbo");
    setPromptPreset(preferences?.prompt_preset || "ru");
    setBeamSize(preferences?.beam_size ?? 5);
    setThreads(preferences?.threads ?? 4);
    setAnalysisLanguage(preferences?.analysis_language || "auto");
  }, [
    profileId,
    preferences?.studio_model,
    preferences?.prompt_preset,
    preferences?.beam_size,
    preferences?.threads,
    preferences?.analysis_language,
  ]);
  async function savePreferences() {
    if (!profileId) return;
    try {
      await request(`/profiles/${profileId}/preferences`, {
        method: "PATCH",
        body: {
          asr: {
            studio_model: model,
            prompt_preset: promptPreset,
            beam_size: beamSize,
            threads,
            analysis_language: analysisLanguage,
          },
        },
      });
      onPreferencesChanged?.();
      setStatus("Параметры ASR сохранены.");
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }
  async function load(signal?: AbortSignal) {
    if (!profileId) {
      setHistory([]);
      return;
    }
    const data = await request<{ transcripts: Transcript[] }>(
      `/transcripts?profile_id=${profileId}&origin=asr_tool`,
      { signal },
    );
    setHistory(data.transcripts || []);
  }
  useEffect(() => {
    const abort = new AbortController();
    setSelected(null);
    setText("");
    setSummary("");
    setPipeline(null);
    setOverrides({});
    setBusy(false);
    setActivity(null);
    lastFile.current = initialFile || null;
    setSourceFile(initialFile || null);
    selectionVersion.current += 1;
    void load(abort.signal).catch((error) => {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    });
    return () => {
      abort.abort();
      controller.current?.abort();
      if (taskId.current)
        void request(`/transcribe/tasks/${encodeURIComponent(taskId.current)}/cancel`, {
          method: "POST",
        }).catch(() => {
          /* The task may already have completed. */
        });
    };
  }, [profileId]);
  useEffect(() => {
    const abort = new AbortController();
    void request<{
      models: string[];
      studio_default?: string;
      items?: { name: string; installed?: boolean; ready?: boolean; runtime_installed?: boolean }[];
    }>("/whisper/models", {
      signal: abort.signal,
    })
      .then((data) => {
        if (abort.signal.aborted) return;
        setModels(data.models || []);
        setModelReadiness(
          Object.fromEntries(
            (data.items || []).map((item) => [
              item.name,
              item.ready ?? (item.installed === true && item.runtime_installed !== false),
            ]),
          ),
        );
      })
      .catch((error) => {
        if (!abort.signal.aborted) setStatus(errorMessage(error));
      });
    return () => abort.abort();
  }, [inventoryRevision]);
  async function transcribe(file?: File) {
    if (!file || !profileId || busy) return;
    if (modelReadiness[model] === false) {
      setStatus("Модель Whisper не готова. Установите или подготовьте её в настройках ASR.");
      return;
    }
    lastFile.current = file;
    setSourceFile(file);
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setStatus(`Транскрибирую ${file.name}…`);
    setActivity("transcribe");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("profile_id", String(profileId));
      body.append("model", model);
      body.append("language", language);
      body.append("prompt_preset", promptPreset);
      body.append("beam_size", String(beamSize));
      body.append("threads", String(threads));
      body.append("store_result", "true");
      body.append("origin", "asr_tool");
      // Keep the accepted id even when Stop/unmount occurs during upload, so
      // a server task accepted after cancellation can still be stopped.
      let task = await request<Task>("/transcribe/tasks", { method: "POST", body });
      if (abort.signal.aborted || controller.current !== abort) {
        await request(`/transcribe/tasks/${encodeURIComponent(task.id)}/cancel`, {
          method: "POST",
        }).catch(() => {});
        return;
      }
      taskId.current = task.id;
      const deadline = Date.now() + 2 * 60 * 60 * 1000;
      while (!["completed", "cancelled", "error"].includes(task.state)) {
        setStatus(task.message || "Идёт транскрибация…");
        if (Date.now() > deadline)
          throw new Error("Истекло время ожидания. Проверьте историю позже.");
        await delay(700, abort.signal);
        task = await request<Task>(`/transcribe/tasks/${encodeURIComponent(task.id)}`, {
          signal: abort.signal,
        });
      }
      if (task.state === "error") throw new Error(task.message || "Ошибка транскрибации.");
      if (task.state === "cancelled") {
        setStatus("Транскрибация остановлена.");
        return;
      }
      setText(task.result?.text || "");
      setActiveTab("text");
      setName(file.name);
      setSelected(null);
      setSummary("");
      if (task.result?.transcript_id) {
        const item = await request<Transcript>(
          `/transcripts/${task.result.transcript_id}?profile_id=${profileId}`,
          { signal: abort.signal },
        );
        choose(item);
      }
      await load(abort.signal);
      setStatus("Транскрибация готова.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        setBusy(false);
        setActivity(null);
        taskId.current = null;
        controller.current = null;
      }
    }
  }
  const transcribeRef = useRef(transcribe);
  transcribeRef.current = transcribe;
  useEffect(() => {
    if (!initialFile || !profileId) return;
    let mounted = true;
    // Defer past StrictMode's setup/cleanup probe so an accepted drop starts once.
    queueMicrotask(() => {
      if (!mounted || busy) return;
      lastFile.current = initialFile;
      setSourceFile(initialFile);
      setName(initialFile.name);
      void transcribeRef.current(initialFile);
      consumedRef.current?.();
    });
    return () => {
      mounted = false;
    };
  }, [initialFile, profileId, busy]);
  function choose(item: Transcript) {
    const version = ++selectionVersion.current;
    setSelected(item);
    setActiveTab("text");
    setText(item.content || "");
    setName(item.name);
    setSummary(item.summary || "");
    setPipeline(null);
    setOverrides({});
    void request<PipelineRun>(scoped(item, "/pipeline/latest"))
      .then((run) => {
        if (selectionVersion.current !== version) return;
        setPipeline(run);
        setSummary(run.summary || item.summary || "");
      })
      .catch(() => {
        /* A transcript may not have been analysed yet. */
      });
  }
  async function save(signal?: AbortSignal) {
    if (!profileId) throw new Error("Сначала выберите профиль.");
    const item = await request<Transcript>(selected ? scoped(selected) : "/transcripts", {
      method: selected ? "PATCH" : "POST",
      signal,
      body: selected
        ? { name, content: text }
        : {
            profile_id: profileId,
            session_id: sessionId,
            name,
            content: text,
            labels: { origin: "asr_tool" },
          },
    });
    signal?.throwIfAborted();
    setSelected(item);
    setName(item.name);
    await load(signal);
    setStatus("Транскрипт сохранён.");
    return item;
  }
  async function run(
    action:
      "save" | "clean" | "summary" | "smart_summary" | "tasks" | "full" | "context" | "delete",
  ) {
    if (busy) return;
    if (action === "full" && !fullAnalysisEnabled) {
      setStatus(
        "Полный анализ отключён. Включите его в настройках ASR после предупреждения о нагрузке.",
      );
      return;
    }
    if (
      action === "full" &&
      !window.confirm(
        "Полный анализ запускает все стадии ASR pipeline и может заметно нагружать CPU/GPU и держать Ollama занятой несколько минут. Продолжить?",
      )
    )
      return;
    if (action === "delete" && selected && !window.confirm("Удалить выбранный транскрипт?")) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    try {
      if (action === "delete" && selected) {
        await request(scoped(selected), { method: "DELETE", signal: abort.signal });
        selectionVersion.current += 1;
        setSelected(null);
        setText("");
        setSummary("");
        setPipeline(null);
        setOverrides({});
        await load(abort.signal);
      } else if (action === "context") {
        const context = await request<Transcript>("/transcripts", {
          method: "POST",
          body: {
            profile_id: profileId,
            session_id: sessionId,
            name: name || "ASR обработанный контекст",
            content: selectedOutput || text,
            labels: { origin: "asr_context", source_run_id: pipeline?.id || null },
          },
          signal: abort.signal,
        });
        await request(`/profiles/${profileId}/preferences`, {
          method: "PATCH",
          body: { settings: { rag_enabled: true } },
          signal: abort.signal,
        });
        onPreferencesChanged?.();
        onContextSaved?.(context);
        setStatus("Контекст сохранён и проиндексирован в RAG.");
      } else {
        const item = await save(abort.signal);
        if (action !== "save") {
          setActivity("analysis");
          const result = await request<PipelineRun>(scoped(item, "/pipeline"), {
            method: "POST",
            body: {
              action,
              preset: action === "summary" ? "fast" : "balanced",
              model_name: "__asr_pipeline__",
            },
            signal: abort.signal,
          });
          setPipeline(result);
          setActiveTab(action === "tasks" ? "tasks" : action === "clean" ? "text" : "summary");
          if (result.cleaned_transcript) setText(result.cleaned_transcript);
          if (result.summary) setSummary(result.summary);
          setStatus("Обработка завершена.");
        }
      }
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        setBusy(false);
        setActivity(null);
        controller.current = null;
      }
    }
  }
  async function updatePipeline(speakers: boolean) {
    if (!selected || !pipeline || busy) return;
    setBusy(true);
    try {
      const run = await request<PipelineRun>(
        scoped(selected, `/pipeline/${pipeline.id}/${speakers ? "speakers" : "summary"}`),
        {
          method: speakers ? "PATCH" : "POST",
          body: speakers ? { overrides } : { save_memory: true },
        },
      );
      setPipeline(run);
      setSummary(run.summary || "");
      setStatus("Результат обновлён.");
    } catch (error) {
      setStatus(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    const stopped = controller.current;
    const stoppedId = taskId.current;
    stopped?.abort();
    controller.current = null;
    taskId.current = null;
    setBusy(false);
    setActivity(null);
    setStatus("Останавливаю обработку…");
    try {
      if (stoppedId)
        await request(`/transcribe/tasks/${encodeURIComponent(stoppedId)}/cancel`, {
          method: "POST",
        });
      else await request("/asr/stop", { method: "POST", body: {} });
      if (controller.current === null) setStatus("Обработка остановлена.");
    } catch (error) {
      if (controller.current === null) setStatus(errorMessage(error));
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([selectedOutput], { type: "text/plain;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${name || "transcript"}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  async function clearHistory() {
    if (!profileId || !window.confirm("Удалить все записи из ASR Studio?")) return;
    setBusy(true);
    try {
      await request(`/transcripts?profile_id=${profileId}&origin=asr_tool`, { method: "DELETE" });
      setSelected(null);
      selectionVersion.current += 1;
      setText("");
      setSummary("");
      setPipeline(null);
      await load();
      setStatus("История ASR очищена.");
    } catch (error) {
      setStatus(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  async function historyAction(item: Transcript, remove: boolean) {
    if (busy) return;
    const newName = remove ? null : window.prompt("Название транскрипта", item.name)?.trim();
    if (remove ? !window.confirm("Удалить выбранный транскрипт?") : !newName) return;
    setBusy(true);
    try {
      const updated = await request<Transcript>(scoped(item), {
        method: remove ? "DELETE" : "PATCH",
        ...(remove ? {} : { body: { name: newName } }),
      });
      if (selected?.id === item.id) {
        if (remove) {
          selectionVersion.current += 1;
          setSelected(null);
          setText("");
          setPipeline(null);
          setSummary("");
        } else choose(updated);
      }
      await load();
      setStatus(remove ? "Транскрипт удалён." : "Название обновлено.");
    } catch (error) {
      setStatus(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  function findNext() {
    if (!textSearch || !editor.current) return;
    setActiveTab("text");
    const start = editor.current.selectionEnd || 0;
    const index = text.toLowerCase().indexOf(textSearch.toLowerCase(), start);
    const found = index >= 0 ? index : text.toLowerCase().indexOf(textSearch.toLowerCase());
    if (found >= 0) {
      const textarea = editor.current;
      window.requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(found, found + textSearch.length);
      });
    } else setStatus("Совпадений не найдено.");
  }
  return (
    <div
      data-asr-layout
      className={`${studio["react-asr-layout"]}${historyCollapsed ? ` ${studio["react-asr-layout--history-collapsed"]}` : ""}`}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = busy ? "none" : "copy";
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (busy) {
          setStatus("Дождитесь завершения обработки или остановите её.");
          return;
        }
        const payload = classifyDrop(event.dataTransfer);
        if (payload.kind !== "media") {
          setStatus(
            payload.kind === "multiple"
              ? "Перетащите один аудио/видеофайл."
              : "ASR Studio принимает только аудио и видео.",
          );
          return;
        }
        if (window.confirm("Запустить транскрибацию файла в ASR Studio?"))
          void transcribe(payload.file);
      }}
    >
      <aside data-tool-controls className={studio["react-tool-controls"]}>
        <VoiceRecorder
          profileId={profileId}
          sessionId={sessionId}
          disabled={busy || !profileId || modelReadiness[model] === false}
          onRecordingReady={(file) => {
            void transcribe(file);
          }}
        />
        {modelReadiness[model] === false && (
          <p className={typography["inline-status"]} role="status">
            Модель не готова к распознаванию. Завершите подготовку в настройках ASR.
          </p>
        )}
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <label className={fields["field"]}>
            <span>Модель Whisper</span>
            <Select
              density="compact"
              className={fields["field__control"]}
              value={model}
              onChange={(event) => setModel(event.target.value)}
            >
              {models.map((item) => (
                <option key={item} value={item}>
                  {item}
                  {modelReadiness[item] === false ? " — не готова" : ""}
                </option>
              ))}
            </Select>
          </label>
          <label className={fields["field"]}>
            <span>Язык</span>
            <Select
              density="compact"
              className={fields["field__control"]}
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              <option value="auto">Авто</option>
              <option value="ru">Русский</option>
              <option value="en">English</option>
              <option value="uk">Українська</option>
            </Select>
          </label>
        </div>
        <FilePicker
          buttonLabel="Выбрать аудио или видео"
          accept="audio/*,video/*"
          disabled={busy || !profileId}
          onChange={(event) => {
            void transcribe(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <p className={typography["inline-status"]} role="status">
          {activity === "transcribe" ? `Идёт транскрибация… ${status}` : status}
        </p>
        {sourceFile && (
          <section className={studio["react-asr-source"]}>
            <strong>{sourceFile.name}</strong>
            {sourceUrl && (
              <audio
                src={sourceUrl}
                controls
                preload="metadata"
                aria-label="Прослушать исходное аудио"
              />
            )}
          </section>
        )}
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={busy || !lastFile.current}
            onClick={() => void transcribe(lastFile.current || undefined)}
          >
            Распознать файл / повторить
          </Button>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              selectionVersion.current += 1;
              setSelected(null);
              setText("");
              setName("Новая транскрибация");
              setSummary("");
              setPipeline(null);
              setOverrides({});
            }}
          >
            Новый транскрипт
          </Button>
        </div>
        <details>
          <summary>Параметры распознавания</summary>
          <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
            <label className={fields["field"]}>
              <span>Подсказка языка</span>
              <Select
                density="compact"
                className={fields["field__control"]}
                value={promptPreset}
                onChange={(event) => setPromptPreset(event.target.value)}
              >
                <option value="auto">Авто</option>
                <option value="ru">Русский</option>
                <option value="en">English</option>
              </Select>
            </label>
            <label className={fields["field"]}>
              <span>Beam size</span>
              <input
                className={fields["field__control"]}
                type="number"
                min="1"
                max="10"
                value={beamSize}
                onChange={(event) => setBeamSize(Number(event.target.value))}
              />
            </label>
            <label className={fields["field"]}>
              <span>Потоки (0 = авто)</span>
              <input
                className={fields["field__control"]}
                type="number"
                min="0"
                max="32"
                value={threads}
                onChange={(event) => setThreads(Number(event.target.value))}
              />
            </label>
            <Button
              size="compact"
              data-control="button"
              variant="ghost"
              disabled={!profileId}
              onClick={() => void savePreferences()}
            >
              Сохранить параметры
            </Button>
          </div>
        </details>
        {busy && (
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            onClick={() => void cancel()}
          >
            Остановить
          </Button>
        )}
      </aside>
      <section data-tool-editor className={studio["react-tool-editor"]}>
        <label className={fields["field"]}>
          <span>Название</span>
          <input
            className={fields["field__control"]}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <label className={fields["field"]}>
            <span>Режим анализа</span>
            <Select
              density="compact"
              className={fields["field__control"]}
              value={analysisMode}
              disabled={busy || !profileId}
              onChange={(event) => setAnalysisMode(event.target.value as typeof analysisMode)}
            >
              <option value="summary">Быстрое саммари</option>
              <option value="smart_summary">Умное саммари</option>
              <option value="full" disabled={!fullAnalysisEnabled}>
                Полный анализ{fullAnalysisEnabled ? "" : " (выключен в настройках)"}
              </option>
            </Select>
          </label>
          <label className={fields["field"]}>
            <span className={fields["field__label"]}>Язык анализа</span>
            <Select
              density="compact"
              className={fields["field__control"]}
              value={analysisLanguage}
              disabled={busy || !profileId}
              onChange={(event) => {
                const value = event.target.value;
                const previous = analysisLanguage;
                setAnalysisLanguage(value);
                setBusy(true);
                void request(`/profiles/${profileId}/preferences`, {
                  method: "PATCH",
                  body: { asr: { analysis_language: value } },
                })
                  .then(() => {
                    onPreferencesChanged?.();
                    setStatus("Язык анализа сохранён.");
                  })
                  .catch((error) => {
                    setAnalysisLanguage(previous);
                    setStatus(errorMessage(error));
                  })
                  .finally(() => setBusy(false));
              }}
            >
              <option value="auto">Авто</option>
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </Select>
          </label>
          <Button
            size="compact"
            data-control="button"
            variant="primary"
            disabled={busy || !text.trim()}
            onClick={() => void run(analysisMode)}
          >
            Запустить анализ
          </Button>
        </div>
        <Tabs
          label="Результаты ASR"
          idPrefix={`${tabsId}-tab`}
          value={activeTab}
          onChange={(value) => setActiveTab(value as typeof activeTab)}
          items={[
            { id: "text", label: "Текст", panelId: `${tabsId}-text` },
            { id: "summary", label: "Анализ", panelId: `${tabsId}-summary` },
            { id: "tasks", label: "Задачи", panelId: `${tabsId}-tasks` },
            { id: "roles", label: "Роли", panelId: `${tabsId}-roles` },
          ]}
        />
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <input
            className={fields["field__control"]}
            aria-label="Поиск в транскрипте"
            value={textSearch}
            onChange={(event) => setTextSearch(event.target.value)}
            placeholder="Поиск в тексте"
          />
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={!textSearch}
            onClick={findNext}
          >
            Следующее совпадение
          </Button>
        </div>
        <TabPanel
          id={`${tabsId}-text`}
          labelledBy={`${tabsId}-tab-text`}
          hidden={activeTab !== "text"}
          className={studio.textPanel}
        >
          <textarea
            ref={editor}
            className={studio["tool-textarea"]}
            rows={12}
            value={text}
            aria-label="Транскрипт"
            onChange={(event) => {
              setText(event.target.value);
              selectionVersion.current += 1;
              setPipeline(null);
              setSummary("");
              setOverrides({});
            }}
          />
        </TabPanel>
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <Button
            size="compact"
            data-control="button"
            variant="primary"
            disabled={busy || !profileId || !text.trim()}
            onClick={() => void run("save")}
          >
            Сохранить
          </Button>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={!selectedOutput.trim() || !onTextReady}
            onClick={() => onTextReady?.(selectedOutput)}
          >
            Вставить в чат
          </Button>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={!selectedOutput.trim() || !onSendText}
            onClick={() => onSendText?.(selectedOutput)}
          >
            Отправить
          </Button>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={!selectedOutput.trim()}
            onClick={download}
          >
            Скачать TXT
          </Button>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={busy || !text.trim()}
            onClick={() => void run("clean")}
          >
            Очистить текст
          </Button>
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={busy || !text.trim()}
            onClick={() => void run("summary")}
          >
            Сводка
          </Button>
          {(
            [
              ["smart_summary", "Умная сводка"],
              ["tasks", "Задачи"],
              ["full", "Полный анализ"],
              ["context", "Сохранить в контекст"],
            ] as const
          ).map(([action, label]) => (
            <Button
              size="compact"
              data-control="button"
              key={action}
              variant="ghost"
              disabled={
                busy || !profileId || !text.trim() || (action === "full" && !fullAnalysisEnabled)
              }
              onClick={() => void run(action)}
            >
              {label}
            </Button>
          ))}
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={!selectedOutput.trim()}
            onClick={() => {
              void copyText(selectedOutput)
                .then(() => setStatus("Скопировано."))
                .catch((error) => setStatus(errorMessage(error)));
            }}
          >
            Копировать
          </Button>
          {selected && (
            <Button
              size="compact"
              data-control="button"
              variant="ghost"
              disabled={busy}
              onClick={() => void run("delete")}
            >
              Удалить
            </Button>
          )}
        </div>
        <TabPanel
          id={`${tabsId}-summary`}
          labelledBy={`${tabsId}-tab-summary`}
          hidden={activeTab !== "summary"}
        >
          {!summary && pipeline?.structured_json == null && (
            <p className={typography.subtle}>Анализ появится после обработки транскрипта.</p>
          )}
          {summary && (
            <section>
              <h4>Сводка</h4>
              <pre className={studio.preformatted}>
                <HighlightedText text={summary} query={textSearch} />
              </pre>
            </section>
          )}
          {pipeline?.structured_json != null && (
            <section>
              <h4>Структурированные данные / задачи</h4>
              <pre className={studio.preformatted}>
                <HighlightedText
                  text={
                    formatAsrStructured(pipeline.structured_json) ||
                    JSON.stringify(pipeline.structured_json, null, 2)
                  }
                  query={textSearch}
                />
              </pre>
            </section>
          )}
        </TabPanel>
        <TabPanel
          id={`${tabsId}-roles`}
          labelledBy={`${tabsId}-tab-roles`}
          hidden={activeTab !== "roles"}
        >
          {!pipeline?.speaker_mapping?.length && (
            <p className={typography.subtle}>Роли появятся после анализа транскрипта.</p>
          )}
          {!!pipeline?.speaker_mapping?.length && (
            <section>
              <h4>Роли</h4>
              {pipeline.speaker_mapping.map((item) => (
                <label key={item.segment_id} className={fields["field"]}>
                  <span>
                    <HighlightedText text={item.text || ""} query={textSearch} />
                  </span>
                  <input
                    className={fields["field__control"]}
                    aria-label={`Роль сегмента ${item.segment_id}`}
                    value={overrides[String(item.segment_id)] ?? item.speaker}
                    onChange={(event) =>
                      setOverrides((previous) => ({
                        ...previous,
                        [String(item.segment_id)]: event.target.value,
                      }))
                    }
                  />
                </label>
              ))}
              <Button
                size="compact"
                data-control="button"
                variant="primary"
                disabled={busy}
                onClick={() => void updatePipeline(true)}
              >
                Сохранить роли
              </Button>
            </section>
          )}
        </TabPanel>
        {pipeline && (
          <Button
            size="compact"
            data-control="button"
            variant="ghost"
            disabled={busy}
            onClick={() => void updatePipeline(false)}
          >
            Пересобрать сводку
          </Button>
        )}
        {pipeline?.warnings?.map((warning) => (
          <p className={typography["inline-status"]} key={warning}>
            {warning}
          </p>
        ))}
        <TabPanel
          id={`${tabsId}-tasks`}
          labelledBy={`${tabsId}-tab-tasks`}
          hidden={activeTab !== "tasks"}
        >
          <pre className={studio.preformatted}>
            <HighlightedText
              text={taskOutput || "Задачи появятся после анализа транскрипта."}
              query={textSearch}
            />
          </pre>
        </TabPanel>
        {pipeline?.stage_timings && (
          <details>
            <summary>Этапы обработки</summary>
            {Object.entries(pipeline.stage_timings).map(([stage, timing]) => (
              <p key={stage}>
                {stage}: {timing.skipped ? "пропущен" : `${timing.elapsed_ms || 0} мс`}
                {timing.model ? ` · ${timing.model}` : ""}
              </p>
            ))}
          </details>
        )}
      </section>
      <SidebarPanel
        data-tool-history
        className={studio["react-tool-history"]}
        id="asr-history-sidebar"
        title="История транскриптов"
        collapsed={historyCollapsed}
        onToggle={() => setHistoryCollapsed((value) => !value)}
        search={
          <input
            className={fields["field__control"]}
            aria-label="Поиск в истории транскриптов"
            placeholder="Поиск в истории"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        }
        actions={
          <>
            <Button
              size="compact"
              data-control="button"
              variant="ghost"
              disabled={busy}
              onClick={() => void load().catch((error) => setStatus(errorMessage(error)))}
            >
              Обновить
            </Button>
            <Button
              size="compact"
              data-control="button"
              variant="ghost"
              disabled={busy || !history.length}
              onClick={() => void clearHistory()}
            >
              Очистить
            </Button>
          </>
        }
      >
        <AsrHistory
          items={history.filter((item) =>
            `${item.name}\n${item.content || ""}\n${item.summary || ""}\n${item.language || ""}\n${item.labels?.file_name || ""}`
              .toLowerCase()
              .includes(search.toLowerCase()),
          )}
          selectedId={selected?.id}
          busy={busy}
          onSelect={(item) => {
            const version = ++selectionVersion.current;
            void request<Transcript>(scoped(item))
              .then((transcript) => {
                if (selectionVersion.current !== version) return;
                choose(transcript);
                setHistoryCollapsed(true);
              })
              .catch((error) => {
                if (selectionVersion.current === version) setStatus(errorMessage(error));
              });
          }}
          onRename={(item) => {
            void historyAction(item, false);
          }}
          onDelete={(item) => {
            void historyAction(item, true);
          }}
        />
      </SidebarPanel>
    </div>
  );
}
