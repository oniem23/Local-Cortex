import type { ModelDownload } from "./SettingsDownloads";

export const downloadActive = (item: ModelDownload) =>
  ["pending", "queued", "running", "paused"].includes(item.state || item.status || "");
export const downloadTarget = (item: ModelDownload) =>
  item.model || item.model_name || item.voice_key || "";
export const downloadKey = (item: ModelDownload) =>
  `${item.source || "chat"}:${item.task_id || item.id || downloadTarget(item)}`;
export const downloadCardKey = (item: ModelDownload) =>
  JSON.stringify([
    item.source || "chat",
    downloadTarget(item) || item.task_id || item.id || "unknown",
  ]);

export function downloadTimestamp(item: ModelDownload) {
  const raw = item.started_at || item.created_at;
  if (!raw) return 0;
  const numeric = Number(raw);
  return numeric > 0 ? (numeric < 1e12 ? numeric * 1000 : numeric) : Date.parse(String(raw)) || 0;
}

/** One visible operation per provider/model; preserve raw tasks for polling/guards. */
export function downloadCards(items: ModelDownload[]): ModelDownload[] {
  const cards = new Map<string, ModelDownload>();
  for (const item of items) {
    const key = downloadCardKey(item);
    const previous = cards.get(key);
    if (
      !previous ||
      (downloadActive(item) && !downloadActive(previous)) ||
      (downloadActive(item) === downloadActive(previous) &&
        downloadTimestamp(item) >= downloadTimestamp(previous))
    ) {
      cards.set(key, item);
    }
  }
  return [...cards.values()].sort((a, b) => downloadTimestamp(b) - downloadTimestamp(a));
}

// Keep an accepted task visible until it appears in the server's inventory.
export function mergeDownloads(observed: ModelDownload[], accepted: ModelDownload[]) {
  return [...new Map([...accepted, ...observed].map((item) => [downloadKey(item), item])).values()];
}

export function downloadProgress(item: ModelDownload): number | null {
  if ((item.state || item.status) === "completed") return 100;
  const explicit = item.percent ?? item.progress;
  // ASR file counters do not measure compilation/CoreML preparation.
  if (
    item.source === "asr" &&
    (explicit == null || ["error", "failed"].includes(item.state || item.status || ""))
  )
    return null;
  if (explicit != null && Number.isFinite(Number(explicit)))
    return Math.max(0, Math.min(100, Number(explicit)));
  const total = Number(item.total_bytes ?? item.total);
  const completed = Number(item.downloaded_bytes ?? item.completed);
  if (Number.isFinite(total) && total > 0 && Number.isFinite(completed))
    return Math.max(0, Math.min(100, (completed / total) * 100));
  return null;
}
