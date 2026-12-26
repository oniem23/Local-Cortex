import { useEffect, useRef, useState } from "react";
import { request, errorMessage } from "../../shared/api";
import { watchModelExport } from "./modelTransfer";
/** Closing the UI stops observation; it does not cancel the server export. */
export function useModelExportTask(
  open: boolean,
  updateText: (key: string, value: string) => void,
) {
  const [transferId, setTransferId] = useState<string | null>(null);
  const stopTransferPoll = useRef<(() => void) | null>(null);
  const [transferRevision, setTransferRevision] = useState(0);
  const text = useRef(updateText);
  text.current = updateText;
  const putText = (key: string, value: string) => text.current(key, value);
  useEffect(() => {
    if (!open || !transferId) return;
    const stop = watchModelExport(transferId, {
      progress: (task) =>
        putText(
          "modelTransferStatus",
          `Упаковка: ${task.processed_files || 0}/${task.total_files ?? "?"}`,
        ),
      done: (task) => {
        setTransferId((current) => (current === transferId ? null : current));
        if (task.status === "completed")
          window.location.assign(
            `/model-transfer/exports/${encodeURIComponent(transferId)}/download`,
          );
        else
          putText(
            "modelTransferStatus",
            task.status === "cancelled" ? "Экспорт отменён." : task.error_code || task.status,
          );
      },
      error: (error) =>
        putText(
          "modelTransferStatus",
          `Наблюдение экспорта: ${errorMessage(error)}. При временной ошибке запрос повторится; окно можно закрыть и открыть снова.`,
        ),
    });
    stopTransferPoll.current = stop;
    return () => {
      stop();
      if (stopTransferPoll.current === stop) stopTransferPoll.current = null;
    };
  }, [open, transferId, transferRevision]);
  async function cancelExport() {
    if (transferId) {
      stopTransferPoll.current?.();
      try {
        await request(`/model-transfer/tasks/${encodeURIComponent(transferId)}/cancel`, {
          method: "POST",
          body: {},
        });
        setTransferId((current) => (current === transferId ? null : current));
        putText("modelTransferStatus", "Отмена экспорта запрошена.");
      } catch (error) {
        setTransferRevision((value) => value + 1);
        throw error;
      }
    }
  }
  return { transferId, setTransferId, cancelExport };
}
