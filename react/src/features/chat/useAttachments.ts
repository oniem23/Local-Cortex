import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage, request } from "../../shared/api";
import type { ChatAttachment, Profile } from "../../shared/types";
export interface ComposerAttachment {
  localId: string;
  name: string;
  size: number;
  preview: string;
  status: "uploading" | "ready" | "error";
  server?: ChatAttachment;
  error?: string;
  controller: AbortController;
}
export function useAttachments(
  profile: Profile | undefined,
  sessionId: string | null,
  onError: (message: string) => void,
) {
  const [items, setItems] = useState<ComposerAttachment[]>([]);
  const current = useRef(items);
  current.current = items;
  const scope = useRef({ profileId: profile?.id, sessionId });
  scope.current = { profileId: profile?.id, sessionId };
  const clear = useCallback((deleteRemote = false) => {
    for (const item of current.current) {
      item.controller.abort();
      URL.revokeObjectURL(item.preview);
      if (deleteRemote && item.server?.media_url)
        void request(item.server.media_url, { method: "DELETE" }).catch(() => {});
    }
    current.current = [];
    setItems([]);
  }, []);
  useEffect(() => {
    clear(true);
    return () => {
      for (const item of current.current) {
        item.controller.abort();
        URL.revokeObjectURL(item.preview);
      }
    };
  }, [profile?.id, sessionId, clear]);
  async function add(files: File[]) {
    if (!profile) {
      onError("Сначала выберите профиль.");
      return;
    }
    const settings = (profile.preferences?.settings ?? {}) as Record<string, unknown>;
    if (settings.chat_images_enabled === false) {
      onError("Изображения в чате отключены в настройках профиля.");
      return;
    }
    const maxImages = Math.min(
      10,
      Math.max(1, Number.parseInt(String(settings.max_images_per_message), 10) || 1),
    );
    const fileLimit = Number.parseInt(String(settings.chat_image_max_file_bytes), 10);
    const totalLimit = Number.parseInt(String(settings.chat_image_max_total_bytes), 10);
    const maxBytes = Number.isFinite(fileLimit) && fileLimit > 0 ? fileLimit : 20 * 1024 * 1024;
    const maxTotal = Number.isFinite(totalLimit) && totalLimit > 0 ? totalLimit : 40 * 1024 * 1024;
    let total = current.current.reduce(
      (sum, item) => sum + (item.server?.size_bytes ?? item.size),
      0,
    );
    for (const file of files) {
      if (current.current.length >= maxImages) {
        onError(`Можно прикрепить не больше ${maxImages} изображений.`);
        break;
      }
      if (
        !/^(image\/(png|jpe?g|webp))$/.test(file.type.toLowerCase()) &&
        !(!file.type && /\.(png|jpe?g|webp)$/i.test(file.name))
      ) {
        onError("Поддерживаются только PNG, JPEG и WebP.");
        continue;
      }
      if (file.size > maxBytes || total + file.size > maxTotal) {
        onError("Превышен лимит размера изображений.");
        continue;
      }
      total += file.size;
      const item: ComposerAttachment = {
        localId: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        preview: URL.createObjectURL(file),
        status: "uploading",
        controller: new AbortController(),
      };
      current.current = [...current.current, item];
      setItems(current.current);
      const form = new FormData();
      form.append("file", file);
      form.append("profile_id", String(profile.id));
      if (sessionId) form.append("session_id", sessionId);
      void request<ChatAttachment>("/chat/attachments", {
        method: "POST",
        body: form,
        signal: item.controller.signal,
      })
        .then((server) => {
          if (
            scope.current.profileId !== profile.id ||
            scope.current.sessionId !== sessionId ||
            !current.current.some((entry) => entry.localId === item.localId)
          ) {
            void request(server.media_url, { method: "DELETE" }).catch(() => {});
            return;
          }
          current.current = current.current.map((entry) =>
            entry.localId === item.localId ? { ...entry, status: "ready", server } : entry,
          );
          setItems(current.current);
        })
        .catch((e) => {
          if (item.controller.signal.aborted) return;
          current.current = current.current.map((entry) =>
            entry.localId === item.localId
              ? { ...entry, status: "error", error: errorMessage(e) }
              : entry,
          );
          setItems(current.current);
        });
    }
  }
  function remove(id: string) {
    const item = current.current.find((entry) => entry.localId === id);
    if (!item) return;
    item.controller.abort();
    URL.revokeObjectURL(item.preview);
    if (item.server) void request(item.server.media_url, { method: "DELETE" }).catch(() => {});
    current.current = current.current.filter((entry) => entry.localId !== id);
    setItems(current.current);
  }
  return {
    items,
    add,
    remove,
    clear,
    readyIds: items.flatMap((item) =>
      item.status === "ready" && item.server ? [item.server.id] : [],
    ),
    uploading: items.some((item) => item.status !== "ready"),
  };
}
