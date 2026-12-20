import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import studio from "./RagTools.module.css";
import fields from "../../components/Fields.module.css";
import { Switch } from "../../components/Switch";
import { FilePicker } from "../../components/FilePicker";
import { formatRichMessage } from "../../shared/richText";
import { useEffect, useRef, useState } from "react";
import { request } from "../../shared/api";
import { errorMessage } from "./types";
import { delay } from "./poll";
import { uploadRagBatches, type UploadReport } from "./ragUpload";
import {
  ragError,
  type RagStatus,
  type RagOperation,
  type EmbeddingSetup,
  type RagAudit,
} from "./ragTypes";
import { RagGeneration } from "./RagGeneration";
import { RagAuditPanel } from "./RagAuditPanel";
interface SearchResult {
  chunk_id?: number;
  text?: string;
  content?: string;
  source?: string;
  source_id?: string;
  score?: number;
}
export function RagTool({
  profileId,
  sessionId,
  enabled = false,
  onPreferencesChanged,
  refreshKey = 0,
  onContextDeleted,
}: {
  profileId: number | null;
  sessionId: string | null;
  enabled?: boolean;
  onPreferencesChanged?: () => void;
  refreshKey?: number;
  onContextDeleted?: (sourceId: string) => void;
}) {
  const [snapshot, setSnapshot] = useState<RagStatus | null>(null),
    [setup, setSetup] = useState<EmbeddingSetup | null>(null),
    [query, setQuery] = useState(""),
    [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const [watchReindex, setWatchReindex] = useState(true);
  const loadVersion = useRef(0);
  const reindexController = useRef<AbortController | null>(null);
  const scopeRef = useRef("");
  const [upload, setUpload] = useState<UploadReport | null>(null);
  const [audit, setAudit] = useState<RagAudit | null>(null);
  const [ragEnabled, setRagEnabled] = useState(enabled);
  useEffect(() => setRagEnabled(enabled), [profileId, enabled]);
  const operation = snapshot?.embedding_generation?.operation;
  const operationId = operation?.task_id;
  const reindexActive = ["queued", "running"].includes(operation?.status || "");
  const downloading = ["pending", "running"].includes(setup?.download?.state || "");
  const scope = new URLSearchParams({
    profile_id: String(profileId),
    ...(sessionId ? { session_id: sessionId } : {}),
  }).toString();
  scopeRef.current = scope;
  async function load(signal?: AbortSignal) {
    const version = ++loadVersion.current;
    if (!profileId) {
      setSnapshot(null);
      return;
    }
    const [data, embedding] = await Promise.allSettled([
      request<RagStatus>(`/rag/status?${scope}`, { signal }),
      request<EmbeddingSetup>(`/rag/embedding-setup?profile_id=${profileId}`, { signal }),
    ]);
    if (signal?.aborted || scopeRef.current !== scope || version !== loadVersion.current) return;
    if (data.status === "fulfilled") setSnapshot(data.value);
    else throw data.reason;
    setSetup(
      embedding.status === "fulfilled"
        ? embedding.value
        : { message: errorMessage(embedding.reason) },
    );
  }
  useEffect(() => {
    const abort = new AbortController();
    setWatchReindex(true);
    setResults([]);
    setUpload(null);
    setAudit(null);
    setSnapshot(null);
    setSetup(null);
    setStatus("");
    void load(abort.signal).catch((error) => {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    });
    return () => {
      abort.abort();
      controller.current?.abort();
    };
  }, [profileId, sessionId, refreshKey]);
  useEffect(() => {
    if (!profileId || !operationId || !reindexActive || !watchReindex) return;
    const abort = new AbortController();
    reindexController.current = abort;
    void (async () => {
      const deadline = Date.now() + 2 * 60 * 60 * 1000;
      while (!abort.signal.aborted) {
        if (Date.now() > deadline)
          throw new Error("Истекло время ожидания индексации. Обновите статус позже.");
        const task = await request<RagOperation>(
          `/rag/reindex/${encodeURIComponent(operationId)}?profile_id=${profileId}`,
          { signal: abort.signal },
        );
        abort.signal.throwIfAborted();
        if (scopeRef.current !== scope) return;
        if (!["queued", "running"].includes(task.status)) {
          setStatus(
            task.status === "completed" ? "Переиндексация завершена." : ragError(task.error_code),
          );
          await load(abort.signal);
          return;
        }
        setSnapshot((previous) =>
          previous
            ? {
                ...previous,
                embedding_generation: { ...previous.embedding_generation, operation: task },
              }
            : previous,
        );
        await delay(1000, abort.signal);
      }
    })().catch((error) => {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    });
    return () => abort.abort();
  }, [profileId, sessionId, operationId, reindexActive, watchReindex]);
  useEffect(() => {
    if (!profileId || !downloading) return;
    const abort = new AbortController();
    void (async () => {
      while (!abort.signal.aborted) {
        await delay(1500, abort.signal);
        await load(abort.signal);
      }
    })().catch((error) => {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    });
    return () => abort.abort();
  }, [profileId, sessionId, downloading]);
  async function run(action: string, files?: FileList) {
    if (!profileId || busy) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setStatus("Обрабатываю…");
    try {
      if (action === "refresh" || action === "reindex") setWatchReindex(true);
      if (action === "upload" && files) {
        const report = await uploadRagBatches(
          Array.from(files),
          async (batch) => {
            const body = new FormData();
            batch.forEach((file) => body.append("files", file));
            return request(`/rag/files?profile_id=${profileId}`, {
              method: "POST",
              body,
              signal: abort.signal,
            });
          },
          (progress) => {
            if (!abort.signal.aborted) setUpload(progress);
          },
        );
        if (abort.signal.aborted) return;
        setUpload(report);
      } else if (action === "search") {
        const data = await request<{ results: SearchResult[] }>("/rag/search", {
          method: "POST",
          body: { profile_id: profileId, session_id: sessionId, query: query.trim(), top_k: 5 },
          signal: abort.signal,
        });
        abort.signal.throwIfAborted();
        setResults(data.results || []);
      } else if (action === "reindex") {
        const task = await request<RagOperation>("/rag/reindex", {
          method: "POST",
          body: { profile_id: profileId },
          signal: abort.signal,
        });
        abort.signal.throwIfAborted();
        setSnapshot((previous) => ({
          ...previous,
          embedding_generation: { ...previous?.embedding_generation, operation: task },
        }));
      } else if (["install", "activate", "lexical"].includes(action)) {
        await request(`/rag/embedding-setup/${action}?profile_id=${profileId}`, {
          method: "POST",
          signal: abort.signal,
        });
      } else if (action === "ingest") {
        await request("/rag/ingest", {
          method: "POST",
          body: { profile_id: profileId, force: false },
          signal: abort.signal,
        });
      } else if (action === "audit") {
        const report = await request<RagAudit>(`/rag/audit?profile_id=${profileId}`, {
          signal: abort.signal,
        });
        abort.signal.throwIfAborted();
        setAudit(report);
      } else if (action === "cancel-download" && setup?.download?.task_id) {
        await request(`/models/pull/${encodeURIComponent(setup.download.task_id)}/cancel`, {
          method: "POST",
          body: {},
          signal: abort.signal,
        });
      }
      await load(abort.signal);
      if (abort.signal.aborted) return;
      if (!["search", "audit", "refresh"].includes(action)) {
        setResults([]);
        setAudit(null);
      }
      setStatus("Готово.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  function stopWaiting() {
    controller.current?.abort();
    controller.current = null;
    reindexController.current?.abort();
    setBusy(false);
    setWatchReindex(false);
    setStatus(
      "Ожидание остановлено. Серверная обработка может продолжаться; «Обновить статус» возобновит наблюдение.",
    );
  }
  async function toggleEnabled(value: boolean) {
    if (!profileId) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    try {
      await request(`/profiles/${profileId}/preferences`, {
        method: "PATCH",
        body: { settings: { rag_enabled: value } },
        signal: abort.signal,
      });
      abort.signal.throwIfAborted();
      setRagEnabled(value);
      onPreferencesChanged?.();
      setStatus(value ? "RAG включён для активного профиля." : "RAG выключен.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  async function remove(path: string, context = false) {
    if (!profileId || busy) return;
    if (context && !sessionId) {
      setStatus("Откройте чат, которому принадлежит контекст.");
      return;
    }
    if (!window.confirm("Удалить выбранный источник из RAG?")) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    try {
      await request(
        context
          ? `/rag/contexts?${scope}&source_id=${encodeURIComponent(path)}`
          : `/rag/files?profile_id=${profileId}&path=${encodeURIComponent(path)}`,
        { method: "DELETE", signal: abort.signal },
      );
      await load(abort.signal);
      abort.signal.throwIfAborted();
      setResults([]);
      setAudit(null);
      if (context) onContextDeleted?.(path);
      setStatus("Источник удалён.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <div className={studio["react-tool-stack"]}>
      {!profileId && <p className={typography["inline-status"]}>Сначала выберите профиль.</p>}
      <div className={studio["info-card"]}>
        <span className={studio["info-card__label"]}>Папка источников</span>
        <code>{snapshot?.source_dir || "Выберите профиль"}</code>
      </div>
      <RagGeneration snapshot={snapshot} />
      <label className={fields["field"] + " " + fields["field--checkbox"]}>
        <Switch
          checked={ragEnabled}
          disabled={busy || !profileId}
          onChange={(event) => void toggleEnabled(event.target.checked)}
        />
        <span>Подмешивать RAG-контекст в чат для активного профиля</span>
      </label>
      <p className={typography["subtle"]}>
        Файлов: {snapshot?.file_count || 0}; контекстов: {snapshot?.contexts?.length || 0};
        документов: {snapshot?.stats?.documents || 0}; фрагментов: {snapshot?.stats?.chunks || 0};
        embeddings: {snapshot?.stats?.embeddings || 0}. Индекс:{" "}
        {snapshot?.embedding_generation?.status || "не загружен"}.
      </p>
      <div
        data-rag-actions
        data-control="button-row"
        className={controls["button-row"] + " " + studio["rag-actions"]}
      >
        <div className={studio["rag-upload-action"]}>
          <FilePicker
            buttonLabel="Выбрать файлы"
            multiple
            disabled={busy || reindexActive || !profileId}
            accept={snapshot?.supported_suffixes?.join(",")}
            onChange={(event) => {
              if (event.target.files?.length) void run("upload", event.target.files);
              event.target.value = "";
            }}
          />
        </div>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--primary"]}
          disabled={busy || reindexActive || !profileId}
          onClick={() => void run("ingest")}
        >
          Обновить индекс
        </button>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={
            busy ||
            reindexActive ||
            !profileId ||
            snapshot?.embedding_generation?.status !== "reindex_required"
          }
          onClick={() => void run("reindex")}
        >
          Переиндексировать
        </button>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={busy || !profileId}
          onClick={() => void run("refresh")}
        >
          Обновить статус
        </button>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={busy || !profileId}
          onClick={() => void run("audit")}
        >
          Проверить качество источников
        </button>
      </div>
      {(busy || (reindexActive && watchReindex)) && (
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          type="button"
          onClick={stopWaiting}
        >
          Прекратить ожидание
        </button>
      )}
      {reindexActive && !watchReindex && (
        <p className={typography["subtle"]}>
          Наблюдение индексации приостановлено; серверная задача не отменена.
        </p>
      )}
      <h4>Поиск по смыслу</h4>
      <p className={typography["subtle"]}>
        Модель: {setup?.model || "—"}. {setup?.installed ? "Установлена" : "Не установлена"}
        {setup?.active ? " · Семантический поиск включён" : ""}
      </p>
      {setup?.message && <p className={typography["inline-status"]}>{setup.message}</p>}
      {setup?.download?.message && <p className={typography["subtle"]}>{setup.download.message}</p>}
      {downloading && (
        <progress
          max={setup?.download?.total || 1}
          value={setup?.download?.total ? setup.download.completed || 0 : undefined}
        />
      )}
      <div data-control="button-row" className={controls["button-row"]}>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={busy || reindexActive || downloading || !!setup?.active || !profileId}
          onClick={() => void run(setup?.installed ? "activate" : "install")}
        >
          {setup?.installed ? "Активировать" : "Установить модель"}
        </button>
        {downloading && (
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={busy}
            onClick={() => void run("cancel-download")}
          >
            Отменить загрузку
          </button>
        )}
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={busy || reindexActive || !profileId}
          onClick={() => void run("lexical")}
        >
          Поиск по словам
        </button>
      </div>
      <p className={typography["inline-status"]} role="status">
        {status}
      </p>
      {audit && <RagAuditPanel audit={audit} />}
      {upload && (
        <section>
          <p>
            Обработано {upload.processed}/{upload.total}; добавлено {upload.saved.length}; ошибок{" "}
            {upload.errors.length}.
            {upload.notProcessed ? ` Не подтверждена загрузка: ${upload.notProcessed}.` : ""}
          </p>
          {upload.errors.map((error, index) => (
            <p className={typography["inline-status"]} key={index}>
              {error.file ? `${error.file}: ` : ""}
              {error.message || error.error || error.code}
            </p>
          ))}
        </section>
      )}
      <h4>Источники</h4>
      {!snapshot?.files?.length && !snapshot?.contexts?.length && (
        <p className={typography["subtle"]}>
          Для активного профиля пока нет источников. Добавьте файлы или сохраните ASR результат как
          контекст.
        </p>
      )}
      {snapshot?.files?.map((path) => (
        <div className={studio["rag-file-list__item"]} key={path}>
          <span>{path}</span>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={busy}
            onClick={() => void remove(path)}
          >
            Удалить
          </button>
        </div>
      ))}
      {snapshot?.contexts?.map((item) => (
        <div className={studio["rag-file-list__item"]} key={item.source_id}>
          <span>{item.title || item.source_id}</span>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            disabled={busy || !sessionId}
            onClick={() => void remove(item.source_id, true)}
          >
            Удалить контекст
          </button>
        </div>
      ))}
      <details data-rag-search-section className={studio["rag-search-section"]} open>
        <summary>
          Поиск в знаниях{" "}
          <span className={typography["subtle"]}>
            {results.length ? `Результатов: ${results.length}` : "Поиск по источникам профиля"}
          </span>
        </summary>
        <form
          data-rag-search-form
          className={studio["rag-search-form"]}
          onSubmit={(event) => {
            event.preventDefault();
            void run("search");
          }}
        >
          <label className={fields["field"]}>
            <span className={fields["field__label"]}>Запрос</span>
            <input
              className={fields["field__control"]}
              placeholder="Что найти в источниках?"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--primary"]}
            disabled={busy || !profileId || !query.trim()}
          >
            Найти
          </button>
        </form>
        <div className={studio["rag-search-results"]}>
          {results.map((item, index) => (
            <details
              data-rag-search-result
              className={studio["rag-search-result"]}
              key={`${item.chunk_id ?? item.source_id ?? index}:${query}`}
            >
              <summary>
                <span className={studio["rag-result-title"]}>
                  {item.source || item.source_id || `Результат ${index + 1}`}
                </span>
                {item.score !== undefined && (
                  <span className={typography["subtle"]}>
                    Оценка: {item.score.toLocaleString("ru-RU", { maximumFractionDigits: 3 })}
                  </span>
                )}
              </summary>
              <div className={studio["rag-result-content"]}>
                <div
                  className={studio["rag-result-text"] + " " + studio["message-card__body"]}
                  tabIndex={0}
                  role="region"
                  aria-label="Текст найденного фрагмента"
                  dangerouslySetInnerHTML={{
                    __html: formatRichMessage(item.text || item.content || ""),
                  }}
                />
                {item.chunk_id != null && (
                  <a
                    data-control="button"
                    className={controls["button"] + " " + controls["button--ghost"]}
                    target="_blank"
                    rel="noreferrer"
                    href={`/rag/evidence/${item.chunk_id}?${scope}`}
                  >
                    Открыть источник
                  </a>
                )}
              </div>
            </details>
          ))}
        </div>
      </details>
    </div>
  );
}
