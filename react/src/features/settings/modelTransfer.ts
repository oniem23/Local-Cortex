import { ApiError, request } from "../../shared/api";
export interface TransferTask {
  task_id?: string;
  status: string;
  processed_files?: number;
  total_files?: number;
  error_code?: string;
}
export function watchModelExport(
  taskId: string,
  callbacks: {
    progress(task: TransferTask): void;
    done(task: TransferTask): void;
    error(error: unknown): void;
  },
) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  async function poll() {
    try {
      const task = await request<TransferTask>(
        `/model-transfer/tasks/${encodeURIComponent(taskId)}`,
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      callbacks.progress(task);
      if (["running", "pending"].includes(task.status)) timer = setTimeout(() => void poll(), 1000);
      else callbacks.done(task);
    } catch (error) {
      if (controller.signal.aborted) return;
      callbacks.error(error);
      if (!(error instanceof ApiError) || error.status === 429 || error.status >= 500)
        timer = setTimeout(() => void poll(), 1500);
    }
  }
  void poll();
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
