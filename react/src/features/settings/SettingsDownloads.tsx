import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import downloadStyles from "./SettingsDownloads.module.css";
import installerStyles from "./OllamaInstaller.module.css";
export interface ModelDownload {
  id?: string;
  task_id?: string;
  model?: string;
  model_name?: string;
  voice_key?: string;
  source?: string;
  state?: string;
  status?: string;
  progress?: number | null;
  percent?: number | null;
  message?: string;
  eta_seconds?: number;
  downloaded_bytes?: number;
  completed?: number;
  total_bytes?: number;
  total?: number;
  output_tail?: string[];
  started_at?: string | number;
  created_at?: string | number;
}
export function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const unit = Math.min(Math.floor(Math.log(value) / Math.log(1024)), 4);
  return `${(value / 1024 ** unit).toLocaleString("ru-RU", { maximumFractionDigits: unit ? 1 : 0 })} ${["B", "KB", "MB", "GB", "TB"][unit]}`;
}
interface SettingsDownloadsProps {
  items: ModelDownload[];
  busy: boolean;
  compact?: boolean;
  onCancel(taskId: string): void;
  onRetry(item: ModelDownload): void;
}
export function SettingsDownloads({
  items,
  busy,
  compact,
  onCancel,
  onRetry,
}: SettingsDownloadsProps) {
  const sorted = downloadCards(items);
  const displayed = compact ? sorted.slice(0, 3) : sorted;
  if (!displayed.length)
    return <p className={[typography["subtle"]].join(" ")}>Активных загрузок нет.</p>;
  return (
    <>
      {displayed.map((item) => {
        const progress = downloadProgress(item);
        const state = item.state || item.status || "";
        const target = item.model || item.model_name || item.voice_key || "";
        const downloaded = Number(item.downloaded_bytes || item.completed || 0);
        const total = Number(item.total_bytes || item.total || 0);
        const retryable = ["cancelled", "canceled", "failed", "error", "interrupted"].includes(
          state,
        );
        const taskId = item.task_id || item.id;
        const canCancel = item.source === "chat" && taskId && downloadActive(item);
        const targetActive = items.some(
          (other) =>
            other.source === item.source &&
            downloadTarget(other) === target &&
            downloadActive(other),
        );
        return (
          <article
            data-download-source={item.source || "chat"}
            data-download-target={target}
            className={[
              downloadStyles["download-card"],
              compact ? installerStyles["ollama-installer__download"] : "",
            ].join(" ")}
            key={downloadCardKey(item)}
          >
            <div className={[downloadStyles["download-card__top"]].join(" ")}>
              <strong>{target || "Модель"}</strong>
              <span className={[typography["subtle"]].join(" ")}>
                {(item.source || "chat").toUpperCase()} · {state}
                {progress ? ` · ${progress.toFixed(0)}%` : ""}
              </span>
            </div>
            <div
              className={[downloadStyles["download-progress"]].join(" ")}
              role="progressbar"
              aria-label={`Прогресс загрузки ${target}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress ?? undefined}
              aria-valuetext={
                progress === null ? "Процент загрузки не передаётся сервером" : undefined
              }
            >
              <div
                className={[
                  downloadStyles["download-progress__bar"],
                  progress === null && downloadActive(item)
                    ? downloadStyles["react-download-indeterminate"]
                    : "",
                ].join(" ")}
                style={{ width: progress === null ? "30%" : `${progress}%` }}
              />
            </div>
            <div className={[typography["subtle"]].join(" ")}>
              {item.message || "Ожидание"}
              {downloaded
                ? ` · ${formatBytes(downloaded)}${total ? ` / ${formatBytes(total)}` : ""}`
                : ""}
              {item.eta_seconds && item.eta_seconds > 0
                ? ` · Осталось около ${Math.ceil(item.eta_seconds)} с`
                : ""}
            </div>
            {item.output_tail?.length ? (
              <pre className={[downloadStyles["download-card__log"]].join(" ")}>
                {item.output_tail.slice(-4).join("\n")}
              </pre>
            ) : null}
            {item.source !== "chat" && downloadActive(item) && (
              <p className={[typography["subtle"]].join(" ")}>
                Сервер не поддерживает отмену этой загрузки. Закрытие окна её не остановит.
              </p>
            )}
            {(canCancel || (retryable && target)) && (
              <div className={[controls["button-row"]].join(" ")}>
                {canCancel && (
                  <button
                    className={[controls["button"], controls["button--ghost"]].join(" ")}
                    type="button"
                    disabled={busy}
                    onClick={() => onCancel(taskId!)}
                  >
                    Остановить
                  </button>
                )}
                {retryable && target && (
                  <button
                    className={[controls["button"], controls["button--ghost"]].join(" ")}
                    type="button"
                    disabled={busy || targetActive}
                    onClick={() => onRetry(item)}
                  >
                    Продолжить загрузку
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}
import {
  downloadActive,
  downloadProgress,
  downloadTarget,
  downloadCards,
  downloadCardKey,
} from "./modelOperations";
