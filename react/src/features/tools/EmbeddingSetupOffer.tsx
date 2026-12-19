import { useEffect, useRef, useState } from "react";
import { request, errorMessage } from "../../shared/api";
import { readStored, writeStored } from "../../shared/storage";
import { ConfirmDialog } from "./ConfirmDialog";
interface Setup {
  active?: boolean;
  installed?: boolean;
  model?: string;
}
export function EmbeddingSetupOffer({
  profileId,
  enabled,
  onOpen,
  onError,
}: {
  profileId: number;
  enabled: boolean;
  onOpen: () => void;
  onError: (message: string) => void;
}) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const offered = useRef(false);
  const installController = useRef<AbortController | null>(null);
  useEffect(() => () => installController.current?.abort(), []);
  useEffect(() => {
    if (!enabled || offered.current) return;
    const controller = new AbortController();
    void request<Setup>(`/rag/embedding-setup?profile_id=${profileId}`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted || result.active || !result.model) return;
        const key = `localcortex-semantic-setup:${profileId}:${result.model}`;
        if (readStored(key)) return;
        writeStored(key, "offered");
        offered.current = true;
        setSetup(result);
      })
      .catch(() => {
        // Optional bootstrap prompt must not prevent chat startup.
      });
    return () => controller.abort();
  }, [profileId, enabled]);
  async function approve() {
    const selected = setup;
    setSetup(null);
    if (!selected) return;
    if (selected.installed) {
      onOpen();
      return;
    }
    const controller = new AbortController();
    installController.current = controller;
    try {
      await request(`/rag/embedding-setup/install?profile_id=${profileId}`, {
        method: "POST",
        signal: controller.signal,
      });
      if (!controller.signal.aborted) onOpen();
    } catch (error) {
      if (!controller.signal.aborted) onError(errorMessage(error));
    }
  }
  return (
    <ConfirmDialog
      open={enabled && !!setup}
      title={
        setup?.installed ? "Включить поиск по смыслу?" : "Установить модель для поиска по смыслу?"
      }
      message={
        setup?.installed
          ? "Локальная embedding-модель уже установлена. Откройте настройки знаний, чтобы построить индекс текущего профиля."
          : `Для семантического поиска нужна ${setup?.model || "embedding-модель"}. Можно скачать веса через Ollama; ваши источники останутся локально. Поиск по словам доступен и без установки.`
      }
      confirmLabel={setup?.installed ? "Открыть настройку" : "Установить"}
      onClose={() => setSetup(null)}
      onConfirm={() => void approve()}
    />
  );
}
