import { ApiError, request, scopeQuery } from "../../shared/api";
import type { ChatTask } from "../../shared/types";

export interface TaskUpdate {
  text?: string;
  sequence?: number;
  model?: string;
  status?: string;
  reasoning_delta?: string;
}
export function taskUrl(task: ChatTask, suffix = "") {
  return `/chat/tasks/${encodeURIComponent(task.id || task.task_id || "")}${suffix}?${scopeQuery(task.profile_id, task.session_id)}`;
}
export function watchTask(
  task: ChatTask,
  signal: AbortSignal,
  onUpdate: (update: TaskUpdate) => void,
): Promise<ChatTask> {
  return new Promise((resolve, reject) => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let finished = false;
    const polling = new AbortController();
    let deadlineTimer: ReturnType<typeof setTimeout> | null = null;
    let textSequence = 0;
    let reasoningSequence = 0;
    const created = Date.parse(task.created_at ?? "");
    const elapsed = Number.isFinite(created) ? Math.max(0, Date.now() - created) : 0;
    const deadline =
      Date.now() + Math.max(1000, (task.timeout_seconds || 300) * 1000 - elapsed + 30000);
    function finish(value?: ChatTask, error?: unknown) {
      if (finished) return;
      finished = true;
      source?.close();
      if (timer) clearTimeout(timer);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      polling.abort();
      signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve(value!);
    }
    function abort() {
      finish(undefined, new DOMException("Ожидание остановлено", "AbortError"));
    }
    function terminal(value: ChatTask) {
      if (["completed", "cancelled"].includes(value.state)) {
        finish(value);
        return true;
      }
      if (["failed", "error"].includes(value.state)) {
        finish(undefined, new Error(value.message || "Генерация завершилась ошибкой."));
        return true;
      }
      return false;
    }
    async function poll() {
      try {
        if (Date.now() > deadline) throw new Error("Истекло время ожидания генерации ответа.");
        const value = await request<ChatTask>(taskUrl(task), { signal: polling.signal });
        if (finished || terminal(value)) return;
        timer = setTimeout(poll, 1200);
      } catch (error) {
        if (finished) return;
        // A temporary network failure must not abandon a still-running server task.
        // Authentication and missing-task errors are terminal; retry server and
        // transport failures until the task deadline or an explicit abort.
        if (
          !signal.aborted &&
          Date.now() <= deadline &&
          (!(error instanceof ApiError) || error.status >= 500 || error.status === 429)
        ) {
          timer = setTimeout(poll, 1200);
          return;
        }
        finish(undefined, error);
      }
    }
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
      return;
    }
    if (terminal(task)) return;
    deadlineTimer = setTimeout(
      () => finish(undefined, new Error("Истекло время ожидания генерации ответа.")),
      Math.max(0, deadline - Date.now()),
    );
    if (typeof EventSource !== "undefined") {
      source = new EventSource(taskUrl(task, "/events"));
      for (const kind of [
        "status",
        "model_selected",
        "delta",
        "reasoning",
        "done",
        "cancelled",
        "error",
      ]) {
        source.addEventListener(kind, (event) => {
          if (finished) return;
          if (!(event instanceof MessageEvent)) {
            // Native transport errors carry no application payload. EventSource
            // reconnects itself; keep sequence counters to discard replayed chunks.
            return;
          }
          let data: TaskUpdate & { message?: string };
          try {
            data = JSON.parse(event.data);
          } catch {
            return;
          }
          if (kind === "delta") {
            if (data.sequence && data.sequence <= textSequence) return;
            textSequence = data.sequence || textSequence;
            onUpdate({ text: data.text, status: "streaming" });
          } else if (kind === "reasoning") {
            if (data.sequence && data.sequence <= reasoningSequence) return;
            reasoningSequence = data.sequence || reasoningSequence;
            onUpdate({ reasoning_delta: data.text });
          } else if (kind === "done" || kind === "cancelled")
            finish({ ...task, state: kind === "done" ? "completed" : "cancelled" });
          else if (kind === "error")
            finish(undefined, new Error(data.message || "Генерация завершилась ошибкой."));
          else onUpdate(data);
        });
      }
    }
    void poll();
  });
}
