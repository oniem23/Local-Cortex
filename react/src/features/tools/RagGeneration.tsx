import typography from "../../shared/Typography.module.css";
import studio from "./RagTools.module.css";
import { ragError, type RagStatus } from "./ragTypes";
export function RagGeneration({ snapshot }: { snapshot: RagStatus | null }) {
  const generation = snapshot?.embedding_generation,
    operation = generation?.operation;
  const active = ["queued", "running"].includes(operation?.status || "");
  const state = active
    ? operation!.status
    : operation?.status === "failed" && generation?.status !== "ready"
      ? "failed"
      : generation?.status || "unknown";
  const labels: Record<string, string> = {
    ready: "Индекс готов",
    ingest_required: "Сначала индексируйте файлы",
    reindex_required: "Нужна переиндексация",
    configuration_error: "Ошибка настройки",
    queued: "В очереди",
    running: "Переиндексация…",
    failed: "Ошибка переиндексации",
    unknown: "Статус неизвестен",
  };
  const embedding = snapshot?.embedding || operation?.embedding;
  return (
    <section
      data-rag-generation
      className={studio["rag-generation-card"]}
      data-state={state}
      role="status"
      aria-live="polite"
    >
      <div className={studio["rag-generation-card__header"]}>
        <span className={studio["info-card__label"]}>Семантический индекс</span>
        <strong>
          {state === "ready" && embedding?.provider === "local_hash"
            ? "Лексический индекс готов"
            : labels[state] || state}
        </strong>
      </div>
      <p className={typography["subtle"]}>
        {[embedding?.provider, embedding?.model, embedding?.version].filter(Boolean).join(" • ") ||
          "Embedding provider не настроен."}
        {embedding?.dimensions ? ` • размерность ${embedding.dimensions}` : ""}
      </p>
      <p className={typography["subtle"]}>
        Готово {generation?.indexed_chunks || 0} из {generation?.total_chunks || 0} фрагментов;
        отсутствует {generation?.missing_chunks || 0}; новых или изменённых источников{" "}
        {generation?.pending_sources || 0}.
      </p>
      {embedding?.provider === "local_hash" && (
        <p className={typography["subtle"]}>
          Используется поиск по словам. Семантические embeddings не настроены.
        </p>
      )}
      {active && (
        <>
          <progress
            max={operation?.total_chunks || 1}
            value={operation?.total_chunks ? operation.processed_chunks || 0 : undefined}
          />
          <p className={typography["subtle"]}>
            Обработано {operation?.processed_chunks || 0} из{" "}
            {operation?.total_chunks || generation?.total_chunks || 0}
          </p>
        </>
      )}
      {(state === "failed" || generation?.error_code) && (
        <p className={typography["inline-status"]}>
          {ragError(operation?.error_code || generation?.error_code)}
        </p>
      )}
      {!!generation?.available_generations?.length && (
        <details>
          <summary>Сохранённые индексы ({generation.available_generations.length})</summary>
          {generation.available_generations.map((item) => (
            <p key={item.embedding_model} className={typography["subtle"]}>
              {item.embedding_model} · {item.indexed_chunks} фрагментов
              {item.updated_at ? ` · ${new Date(item.updated_at).toLocaleString()}` : ""}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
