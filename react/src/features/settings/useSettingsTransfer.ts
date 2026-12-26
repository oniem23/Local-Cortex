import { useRef, useState, type RefObject } from "react";
import { request } from "../../shared/api";
import type { TransferTask } from "./modelTransfer";
import { useModelExportTask } from "./useModelExportTask";
import { formatBytes } from "./SettingsDownloads";
import { runtimeRequirements } from "./runtimeMaintenance";

export interface ExportModel {
  id: string;
  name?: string;
  title?: string;
  model_id?: string;
  family?: string;
  size?: number;
  selectable?: boolean;
  reason?: string;
  size_bytes?: number;
}
export interface SettingsTransferOptions {
  open: boolean;
  view: RefObject<{ open: boolean; revision: number }>;
  putText(key: string, value: string): void;
  refreshInventory(): Promise<void>;
}
export function useSettingsTransfer({
  open,
  view,
  putText,
  refreshInventory,
}: SettingsTransferOptions) {
  const [previewModels, setPreviewModels] = useState<ExportModel[] | null>(null);
  const [exportSize, setExportSize] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const pending = useRef<Promise<void> | null>(null);
  const previewRevision = useRef(0);
  const acceptedTask = useRef<string | null>(null);
  const task = useModelExportTask(open, putText);
  acceptedTask.current = task.transferId;
  function exclusive(operation: () => Promise<void>): Promise<void> {
    if (pending.current) return pending.current;
    const promise = operation().finally(() => {
      if (pending.current === promise) pending.current = null;
    });
    pending.current = promise;
    return promise;
  }
  function scope() {
    const revision = view.current.revision;
    return () => view.current.open && view.current.revision === revision;
  }
  function dismissPreview() {
    previewRevision.current += 1;
    setPreviewModels(null);
  }
  function previewExport() {
    return exclusive(async () => {
      if (acceptedTask.current) throw new Error("Дождитесь завершения экспорта или отмените его.");
      const current = scope();
      const revision = ++previewRevision.current;
      const data = await request<{ models?: ExportModel[]; total_unique_size?: number }>(
        "/model-transfer/export-preview",
      );
      if (!current() || revision !== previewRevision.current) return;
      setExportSize(data.total_unique_size || 0);
      setPreviewModels(data.models || []);
      setSelected((data.models || []).filter((item) => item.selectable).map((item) => item.id));
    });
  }
  function createExport() {
    return exclusive(async () => {
      if (acceptedTask.current) throw new Error("Дождитесь завершения экспорта или отмените его.");
      if (!selected.length) return;
      const result = await request<TransferTask>("/model-transfer/exports", {
        method: "POST",
        body: { models: selected },
      });
      // Acceptance is server state and must survive closing the settings view.
      acceptedTask.current = result.task_id || null;
      task.setTransferId(acceptedTask.current);
      dismissPreview();
    });
  }
  function importBundle(file: File) {
    return exclusive(async () => {
      if (acceptedTask.current) throw new Error("Дождитесь завершения экспорта или отмените его.");
      const current = scope();
      const form = new FormData();
      form.append("bundle", file, file.name);
      const result = await request<{
        upload_id: string;
        models?: unknown[];
        runtime_requirements?: string[];
        total_size?: number;
      }>("/model-transfer/import-inspect", { method: "POST", body: form });
      const remove = () =>
        request(`/model-transfer/uploads/${encodeURIComponent(result.upload_id)}`, {
          method: "DELETE",
        });
      if (!current()) {
        await remove();
        return;
      }
      let applied;
      try {
        const requirements = runtimeRequirements(result.runtime_requirements || []);
        const notice = requirements
          ? ` На целевом устройстве потребуются локальные runtime: ${requirements}.`
          : "";
        putText(
          "modelTransferStatus",
          `Bundle исправен: ${result.models?.length || 0} моделей, ${formatBytes(result.total_size || 0)}.${notice}`,
        );
        if (
          !window.confirm(
            `Импортировать ${result.models?.length || 0} моделей? Существующие отличающиеся файлы не будут заменены.${notice}`,
          )
        ) {
          await remove();
          return;
        }
        if (!current()) {
          await remove();
          return;
        }
        applied = await request<{
          published_files?: number;
          skipped_files?: number;
          runtime_requirements?: string[];
        }>("/model-transfer/imports", { method: "POST", body: { upload_id: result.upload_id } });
      } catch (error) {
        // DELETE is idempotent and removes any remaining inspected upload.
        try {
          await remove();
        } catch {
          /* Preserve the original import error. */
        }
        throw error;
      }
      await refreshInventory();
      if (!current()) return;
      const requirements = runtimeRequirements(applied.runtime_requirements || []);
      putText(
        "modelTransferStatus",
        `Импорт завершён: добавлено файлов ${applied.published_files || 0}, идентичных пропущено ${applied.skipped_files || 0}.${requirements ? ` Проверьте локальные runtime: ${requirements}.` : ""}`,
      );
    });
  }
  function cleanupUploads() {
    return exclusive(async () => {
      if (window.confirm("Удалить временные загруженные архивы моделей?"))
        await request("/model-transfer/uploads", { method: "DELETE" });
    });
  }
  return {
    transferId: task.transferId,
    previewModels,
    exportSize,
    selected,
    setSelected,
    importInput,
    previewExport,
    createExport,
    importBundle,
    cancelExport: task.cancelExport,
    dismissPreview,
    chooseImport: () => importInput.current?.click(),
    cleanupUploads,
  };
}
export type SettingsTransferState = ReturnType<typeof useSettingsTransfer>;
