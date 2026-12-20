import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import studio from "./Studio.module.css";
import fields from "../../components/Fields.module.css";
import { readStored, writeStored, storageKeys } from "../../shared/storage";
import { Select } from "../../components/Select";
import { useEffect, useRef, useState } from "react";
import { request } from "../../shared/api";
import { errorMessage, type ToolPreferences } from "./types";
import { delay } from "./poll";
interface Voice {
  available?: boolean;
  id: string;
  name: string;
  language?: string;
  provider?: string;
}
interface Record {
  id: string;
  text?: string;
  preview?: string;
  status: string;
  error?: string;
  voice_name?: string;
  voice_id?: string;
  created_at?: string;
  updated_at?: string;
  base_output_url?: string;
  processed_output_url?: string;
  processed_outputs?: { [speed: string]: { speed?: number; url?: string } };
}
export function TtsTool({
  latestAssistantText = "",
  profileId,
  preferences,
  onPreferencesChanged,
  visible = true,
  inventoryRevision = 0,
}: {
  latestAssistantText?: string;
  profileId?: number | null;
  preferences?: ToolPreferences["tts"];
  onPreferencesChanged?: () => void;
  visible?: boolean;
  inventoryRevision?: number;
}) {
  const [voices, setVoices] = useState<Voice[]>([]),
    [history, setHistory] = useState<Record[]>([]);
  const [voice, setVoice] = useState(""),
    [text, setText] = useState(""),
    [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<Record | null>(null),
    [speed, setSpeed] = useState(1);
  const controller = useRef<AbortController | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const loadVersion = useRef(0);
  const [historyCollapsed, setHistoryCollapsed] = useState(
    () => readStored(storageKeys.ttsHistoryCollapsed) === "1",
  );
  useEffect(
    () => writeStored(storageKeys.ttsHistoryCollapsed, historyCollapsed ? "1" : ""),
    [historyCollapsed],
  );
  const [speedOptions, setSpeedOptions] = useState([1, 1.25, 1.5, 1.75, 1.9, 2]);
  const [maxTextChars, setMaxTextChars] = useState<number | null>(null);
  const voiceReady = voices.some((item) => item.id === voice && item.available !== false);
  useEffect(() => {
    if (!visible) {
      player.current?.pause();
      if (player.current) player.current.currentTime = 0;
    }
    return () => {
      player.current?.pause();
    };
  }, [visible]);
  useEffect(() => {
    setVoice(preferences?.voice_id || voices[0]?.id || "");
    setSpeed(Number(preferences?.speed) || 1);
  }, [profileId, preferences?.voice_id, preferences?.speed]);
  async function savePreferences() {
    if (!profileId) return;
    try {
      await request(`/profiles/${profileId}/preferences`, {
        method: "PATCH",
        body: {
          tts: {
            provider:
              voices.find((item) => item.id === voice)?.provider ||
              preferences?.provider ||
              "piper",
            voice_id: voice,
            speed: String(speed),
          },
        },
      });
      onPreferencesChanged?.();
      setStatus("Параметры TTS сохранены.");
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }
  async function load(signal?: AbortSignal) {
    const version = ++loadVersion.current;
    const [available, previous, health] = await Promise.all([
      request<{ items: Voice[] }>("/tts/voices", { signal }),
      request<{ items: Record[] }>("/tts/history", { signal }),
      request<{ speed_options?: number[]; max_text_chars?: number }>("/tts/health", { signal }),
    ]);
    if (signal?.aborted || version !== loadVersion.current) return;
    setVoices(available.items);
    setVoice(
      (value) => value || available.items.find((item) => item.available !== false)?.id || "",
    );
    setHistory(previous.items);
    if (health.speed_options?.length) {
      const allowed = health.speed_options;
      setSpeedOptions(allowed);
      setSpeed((value) => (allowed.includes(value) ? value : allowed.includes(1) ? 1 : allowed[0]));
    }
    setMaxTextChars(health.max_text_chars || null);
  }
  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal).catch((error) => {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    });
    return () => {
      abort.abort();
    };
  }, [inventoryRevision]);
  useEffect(() => () => controller.current?.abort(), []);
  async function wait(record: Record, signal: AbortSignal) {
    signal.throwIfAborted();
    const deadline = Date.now() + 30 * 60 * 1000;
    while (
      ["queued", "running", "processing", "generating", "processing_speed"].includes(record.status)
    ) {
      if (Date.now() > deadline)
        throw new Error("Истекло время ожидания. Проверьте историю позже.");
      await delay(700, signal);
      record = await request<Record>(`/tts/history/${encodeURIComponent(record.id)}`, { signal });
    }
    signal.throwIfAborted();
    if (record.status === "error") throw new Error(record.error || "Ошибка генерации речи.");
    return record;
  }
  async function generate(process = false, requestedSpeed = speed) {
    if (busy) return;
    if (!process && !voiceReady) {
      setStatus("Выбранный голос недоступен. Обновите список или выберите другой голос.");
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setStatus("Обрабатываю аудио…");
    try {
      const created = await request<Record>(process ? "/tts/process-speed" : "/tts/generate", {
        method: "POST",
        body: process
          ? { id: selected?.id, speed: requestedSpeed }
          : {
              text: text.trim(),
              voice_id: voice,
              provider: voices.find((item) => item.id === voice)?.provider,
            },
        signal: abort.signal,
      });
      let completed = await wait(created, abort.signal);
      if (!process && requestedSpeed !== 1) {
        const adjusted = await request<Record>("/tts/process-speed", {
          method: "POST",
          body: { id: completed.id, speed: requestedSpeed },
          signal: abort.signal,
        });
        completed = await wait(adjusted, abort.signal);
      }
      abort.signal.throwIfAborted();
      if (controller.current !== abort) return;
      setSelected(completed);
      await load(abort.signal);
      abort.signal.throwIfAborted();
      setStatus("Аудио готово.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Удалить запись озвучивания?")) return;
    try {
      await request(`/tts/history/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (selected?.id === id) setSelected(null);
      await load();
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }
  async function selectRecord(item: Record) {
    if (busy) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    try {
      let record = await request<Record>(`/tts/history/${encodeURIComponent(item.id)}`, {
        signal: abort.signal,
      });
      record = await wait(record, abort.signal);
      if (
        speed !== 1 &&
        !Object.values(record.processed_outputs || {}).some(
          (output) => Number(output.speed) === speed && output.url,
        ) &&
        record.status === "completed"
      ) {
        record = await wait(
          await request<Record>("/tts/process-speed", {
            method: "POST",
            body: { id: record.id, speed },
            signal: abort.signal,
          }),
          abort.signal,
        );
      }
      abort.signal.throwIfAborted();
      if (controller.current !== abort) return;
      setSelected(record);
      setText(record.text || "");
      setStatus("Запись загружена.");
      if (window.innerWidth < 800) setHistoryCollapsed(true);
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  async function clearHistory() {
    if (!window.confirm("Очистить всю историю озвучивания?")) return;
    try {
      await request("/tts/history", { method: "DELETE" });
      setSelected(null);
      await load();
      setStatus("История очищена.");
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }
  function stopWaiting() {
    controller.current?.abort();
    controller.current = null;
    player.current?.pause();
    setBusy(false);
    setStatus(
      "Ожидание остановлено. Генерация на сервере может продолжаться; обновите историю позже.",
    );
  }
  const processed = Object.values(selected?.processed_outputs || {}).find(
    (item) => Number(item.speed) === speed,
  )?.url;
  const audioUrl = speed === 1 ? selected?.base_output_url : processed;
  const downloadUrl = audioUrl ? new URL(audioUrl, window.location.origin) : null;
  downloadUrl?.searchParams.set("download", "true");
  const tooLong = maxTextChars !== null && text.trim().length > maxTextChars;
  return (
    <div className={studio["react-tts-layout"]}>
      <section data-tool-editor className={studio["react-tool-editor"]}>
        <label className={fields["field"]}>
          <span className={fields["field__label"]}>Голос</span>
          <Select
            className={fields["field__control"]}
            value={voice}
            onChange={(event) => setVoice(event.target.value)}
          >
            <option value="">{voices.length ? "Выберите голос" : "Нет локальных голосов"}</option>
            {voice && !voices.some((item) => item.id === voice) && (
              <option value={voice} disabled>
                {voice} — недоступен
              </option>
            )}
            {voices.map((item) => (
              <option key={item.id} value={item.id} disabled={item.available === false}>
                {item.name} {item.language}
              </option>
            ))}
          </Select>
        </label>
        {voice && !voiceReady && (
          <p className={typography["inline-status"]} role="status">
            Выбранный голос недоступен локально. Обновите список или выберите другой голос.
          </p>
        )}
        <label className={fields["field"]}>
          <span className={fields["field__label"]}>Скорость</span>
          <Select
            className={fields["field__control"]}
            value={speed}
            disabled={busy}
            onChange={(event) => {
              const next = Number(event.target.value);
              setSpeed(next);
              if (
                selected &&
                next !== 1 &&
                !Object.values(selected.processed_outputs || {}).some(
                  (output) => Number(output.speed) === next && output.url,
                )
              )
                void generate(true, next);
            }}
          >
            {speedOptions.map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </Select>
        </label>
        <textarea
          className={studio["tool-textarea"]}
          rows={8}
          aria-label="Текст для озвучивания"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {maxTextChars && (
          <p
            className={tooLong ? typography["inline-status"] : typography["subtle"]}
            role={tooLong ? "alert" : undefined}
          >
            {text.trim().length} / {maxTextChars} символов
            {tooLong ? " — сократите текст перед озвучиванием." : ""}
          </p>
        )}
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--primary"]}
            disabled={busy || !voiceReady || !text.trim() || tooLong}
            onClick={() => void generate()}
          >
            Озвучить
          </button>
          {busy && (
            <button
              data-control="button"
              className={controls["button"] + " " + controls["button--ghost"]}
              type="button"
              onClick={stopWaiting}
            >
              Прекратить ожидание
            </button>
          )}
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={!profileId || !voiceReady}
            onClick={() => void savePreferences()}
          >
            Сохранить голос и скорость
          </button>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={!latestAssistantText}
            onClick={() => setText(latestAssistantText)}
          >
            Последний ответ
          </button>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={busy}
            onClick={() => {
              void load().catch((error) => setStatus(errorMessage(error)));
            }}
          >
            Обновить голоса и историю
          </button>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={busy || !history.length}
            onClick={() => void clearHistory()}
          >
            Очистить историю
          </button>
        </div>
        <p className={typography["inline-status"]} role="status">
          {status}
        </p>
        {selected && (
          <div>
            <audio ref={player} controls src={audioUrl} />
            {audioUrl && (
              <a
                data-control="button"
                className={controls["button"] + " " + controls["button--ghost"]}
                href={downloadUrl?.toString()}
                download
              >
                Скачать аудио
              </a>
            )}
            <button
              data-control="button"
              className={controls["button"] + " " + controls["button--ghost"]}
              disabled={busy}
              onClick={() => void generate(true)}
            >
              Применить скорость
            </button>
          </div>
        )}
      </section>
      <aside data-tool-history className={studio["react-tool-history"]}>
        <div data-control="button-row" data-tool-field-row className={controls["button-row"]}>
          <h4>История озвучивания</h4>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            onClick={() => setHistoryCollapsed((value) => !value)}
          >
            {historyCollapsed ? "Показать" : "Скрыть"}
          </button>
        </div>
        <div hidden={historyCollapsed} className={studio["tool-history"]}>
          {!history.length && <p className={typography["subtle"]}>Записей озвучки пока нет.</p>}
          {history.map((item) => (
            <article
              key={item.id}
              className={`${studio["tool-history__item"]}${selected?.id === item.id ? ` ${studio["tool-history__item--active"]}` : ""}`}
            >
              <button
                className={studio["tool-history__content"]}
                disabled={busy}
                onClick={() => {
                  void selectRecord(item);
                }}
              >
                <span className={studio["tool-history__title"]}>
                  {item.preview || item.text || item.id}
                </span>
                <span className={studio["tool-history__meta"]}>
                  {[
                    item.voice_name || item.voice_id,
                    item.status,
                    item.updated_at || item.created_at
                      ? new Date(item.updated_at || item.created_at!).toLocaleString()
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </span>
              </button>
              <button
                className={studio["tool-history__delete"]}
                aria-label="Удалить запись озвучивания"
                disabled={busy}
                onClick={() => void remove(item.id)}
              >
                ×
              </button>
            </article>
          ))}
        </div>
      </aside>
    </div>
  );
}
