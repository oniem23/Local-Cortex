import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import styles from "./VoiceRecorder.module.css";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { request } from "../../shared/api";
import { delay } from "./poll";
import { errorMessage } from "./types";
import { VoiceModelMenu } from "./VoiceModelMenu";
export interface VoiceRecorderProps {
  profileId?: number | null;
  sessionId?: string | null;
  disabled?: boolean;
  compact?: boolean;
  model?: string;
  promptPreset?: string;
  onModelChanged?: () => void;
  onTextReady?: (text: string) => void;
  onRecordingReady?: (file: File) => void;
  onError?: (message: string) => void;
}
export function VoiceRecorder({
  profileId,
  sessionId,
  disabled,
  onTextReady,
  onRecordingReady,
  onError,
  compact = false,
  model = "medium",
  promptPreset = "auto",
  onModelChanged,
}: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [seconds, setSeconds] = useState(0);
  const [selectedModel, setSelectedModel] = useState(model);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => setSelectedModel(model), [model]);
  function openModelMenu(target: HTMLButtonElement, x?: number, y?: number) {
    if (recording || busy || disabled || onRecordingReady) return;
    target.focus();
    const rect = target.getBoundingClientRect();
    setMenuPosition({ x: x || rect.left, y: y || rect.bottom });
  }
  function modelMenuKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (
      (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) &&
      !recording &&
      !busy &&
      !disabled &&
      !onRecordingReady
    ) {
      event.preventDefault();
      openModelMenu(event.currentTarget);
    }
  }
  async function selectModel(name: string) {
    setMenuPosition(null);
    try {
      if (profileId)
        await request(`/profiles/${profileId}/preferences`, {
          method: "PATCH",
          body: { chat: { dictation_model: name } },
        });
      setSelectedModel(name);
      onModelChanged?.();
      setStatus(`Модель диктовки: ${name}`);
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    chunks = useRef<Blob[]>([]),
    controller = useRef<AbortController | null>(null),
    taskId = useRef<string | null>(null),
    mounted = useRef(true);
  const recordingVersion = useRef(0);
  const onTextRef = useRef(onTextReady),
    onFileRef = useRef(onRecordingReady);
  onTextRef.current = onTextReady;
  onFileRef.current = onRecordingReady;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  function reportError(error: unknown) {
    const message = errorMessage(error);
    setStatus(message);
    onErrorRef.current?.(message);
  }
  function release() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recordingVersion.current += 1;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
      controller.current?.abort();
      if (taskId.current)
        void request(`/transcribe/tasks/${encodeURIComponent(taskId.current)}/cancel`, {
          method: "POST",
        }).catch(() => {
          /* The task may already have completed. */
        });
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  async function transcribe(file: File) {
    if (onFileRef.current) {
      onFileRef.current(file);
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setStatus("Распознаю запись…");
    try {
      const inventory = await request<{
        items?: { name: string; ready?: boolean; installed?: boolean }[];
      }>("/whisper/models", { signal: abort.signal });
      abort.signal.throwIfAborted();
      const selected = inventory.items?.find((item) => item.name === selectedModel);
      if (selected && (selected.ready === false || selected.installed === false))
        throw new Error(
          `Модель диктовки «${selectedModel}» не готова. Завершите её подготовку в настройках ASR и выберите её для микрофона.`,
        );
      const body = new FormData();
      body.append("file", file);
      body.append("store_result", "false");
      body.append("model", selectedModel);
      body.append("prompt_preset", promptPreset);
      body.append("language", ["ru", "en", "uk"].includes(promptPreset) ? promptPreset : "auto");
      if (profileId) body.append("profile_id", String(profileId));
      if (sessionId) body.append("session_id", sessionId);
      type Task = { id: string; state: string; message?: string; result?: { text?: string } };
      // Preserve a late accepted id so Stop/unmount can still stop the server task.
      let task = await request<Task>("/transcribe/tasks", { method: "POST", body });
      if (!mounted.current || abort.signal.aborted || controller.current !== abort) {
        await request(`/transcribe/tasks/${encodeURIComponent(task.id)}/cancel`, {
          method: "POST",
        }).catch(() => {});
        return;
      }
      taskId.current = task.id;
      const deadline = Date.now() + 10 * 60 * 1000;
      while (!["completed", "cancelled", "error", "failed"].includes(task.state)) {
        if (Date.now() > deadline) throw new Error("Истекло время ожидания транскрибации.");
        await delay(700, abort.signal);
        task = await request<Task>(`/transcribe/tasks/${encodeURIComponent(task.id)}`, {
          signal: abort.signal,
        });
      }
      abort.signal.throwIfAborted();
      if (!mounted.current || controller.current !== abort) return;
      if (task.state === "error" || task.state === "failed")
        throw new Error(task.message || "Ошибка распознавания.");
      if (task.state === "completed") {
        const text = task.result?.text?.trim();
        if (!text)
          throw new Error(
            "Речь не распознана: сервер вернул пустой текст. Попробуйте записать ещё раз.",
          );
        onTextRef.current?.(text);
        setStatus("Запись добавлена к промпту.");
      }
    } catch (error) {
      if (!abort.signal.aborted) reportError(error);
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        taskId.current = null;
        if (mounted.current) setBusy(false);
      }
    }
  }
  async function start() {
    if (disabled || busy || recording) return;
    const version = ++recordingVersion.current;
    setBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
        throw new Error(
          "Запись микрофона недоступна в этом браузере. Откройте приложение через localhost или HTTPS.",
        );
      const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || recordingVersion.current !== version) {
        audio.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = audio;
      chunks.current = [];
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find(
        (type) => MediaRecorder.isTypeSupported(type),
      );
      const device = new MediaRecorder(audio, mimeType ? { mimeType } : undefined);
      recorder.current = device;
      device.ondataavailable = (event) => {
        if (mounted.current && recordingVersion.current === version && event.data.size)
          chunks.current.push(event.data);
      };
      device.onstop = () => {
        if (stream.current === audio) release();
        else audio.getTracks().forEach((track) => track.stop());
        if (!mounted.current || recordingVersion.current !== version) return;
        setRecording(false);
        const mime = device.mimeType || "audio/webm";
        const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
        const file = new File(chunks.current, `recording.${extension}`, { type: mime });
        if (file.size) void transcribe(file);
        else
          reportError(
            new Error("Запись не содержит аудио. Проверьте микрофон и попробуйте ещё раз."),
          );
      };
      device.onerror = () => {
        if (stream.current === audio) release();
        else audio.getTracks().forEach((track) => track.stop());
        if (mounted.current && recordingVersion.current === version) {
          setRecording(false);
          reportError(new Error("Не удалось записать аудио."));
        }
      };
      device.start();
      setSeconds(0);
      setRecording(true);
      setStatus("Идёт запись…");
    } catch (error) {
      if (recordingVersion.current === version) {
        release();
        if (mounted.current) reportError(error);
      }
    } finally {
      if (mounted.current && recordingVersion.current === version) setBusy(false);
    }
  }
  async function cancel() {
    recordingVersion.current += 1;
    const task = taskId.current;
    controller.current?.abort();
    controller.current = null;
    taskId.current = null;
    setBusy(false);
    setStatus(
      task
        ? "Отмена распознавания запрошена."
        : "Ожидание остановлено. Если загрузка ещё идёт, задача будет отменена после принятия сервером.",
    );
    if (task) {
      try {
        await request(`/transcribe/tasks/${encodeURIComponent(task)}/cancel`, { method: "POST" });
      } catch (error) {
        if (mounted.current && controller.current === null) setStatus(errorMessage(error));
      }
    }
  }
  if (compact)
    return (
      <>
        <button
          type="button"
          className={`${styles["input-mic-button"]}${recording ? ` ${styles["is-recording"]}` : ""}`}
          aria-label={
            busy ? "Отменить распознавание" : recording ? "Остановить запись" : "Записать голос"
          }
          title={status || "Записать голос; правая кнопка — модель диктовки"}
          disabled={disabled}
          aria-pressed={recording}
          aria-keyshortcuts="Shift+F10"
          onKeyDown={modelMenuKey}
          onClick={() =>
            busy ? void cancel() : recording ? recorder.current?.stop() : void start()
          }
          onContextMenu={(event) => {
            if (!recording && !busy && !onRecordingReady) {
              event.preventDefault();
              openModelMenu(event.currentTarget, event.clientX, event.clientY);
            }
          }}
        >
          {busy && <span className={styles["input-mic-spinner"]} aria-hidden="true" />}
          {busy || recording ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="7" y="7" width="10" height="10" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect
                x="9"
                y="2"
                width="6"
                height="12"
                rx="3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
        {menuPosition && (
          <VoiceModelMenu
            model={selectedModel}
            position={menuPosition}
            onSelect={(name) => {
              void selectModel(name);
            }}
            onClose={() => setMenuPosition(null)}
          />
        )}
        <span role="status" className={styles.status}>
          {status}
        </span>
      </>
    );
  return (
    <div data-control="button-row" className={controls["button-row"]}>
      <button
        data-control="button"
        type="button"
        className={`${controls["button"]} ${recording ? controls["button--primary"] : controls["button--ghost"]}`}
        aria-label={recording ? "Остановить запись" : "Записать голос"}
        disabled={disabled || busy}
        aria-pressed={recording}
        aria-keyshortcuts="Shift+F10"
        onKeyDown={modelMenuKey}
        onClick={() => (recording ? recorder.current?.stop() : void start())}
        onContextMenu={(event) => {
          if (!recording && !busy && !onRecordingReady) {
            event.preventDefault();
            openModelMenu(event.currentTarget, event.clientX, event.clientY);
          }
        }}
      >
        {recording ? `Остановить запись · ${seconds} с` : "Микрофон"}
      </button>
      {!onRecordingReady && (
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          type="button"
          disabled={disabled || busy || recording}
          aria-label="Выбрать модель диктовки"
          aria-haspopup="menu"
          aria-expanded={!!menuPosition}
          onClick={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            setMenuPosition((value) => (value ? null : { x: bounds.left, y: bounds.bottom }));
          }}
        >
          ⌄
        </button>
      )}
      {menuPosition && (
        <VoiceModelMenu
          model={selectedModel}
          position={menuPosition}
          onSelect={(name) => {
            void selectModel(name);
          }}
          onClose={() => setMenuPosition(null)}
        />
      )}
      {busy && (
        <button
          data-control="button"
          type="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          onClick={() => void cancel()}
        >
          Отменить распознавание
        </button>
      )}
      <span className={typography["inline-status"]} role="status">
        {status}
      </span>
    </div>
  );
}
