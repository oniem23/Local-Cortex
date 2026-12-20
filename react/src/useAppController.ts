import type { DragEvent } from "react";
import { classifyDrop } from "./features/chat/fileDrop";
import { useEffect, useRef, useState } from "react";
import { useToasts } from "./components/ToastStack";
import { useChat } from "./features/chat/useChat";
import { createSearchWait } from "./features/chat/searchWait";
import { useAttachments } from "./features/chat/useAttachments";
import { type ToolId } from "./features/tools/ToolsWorkspace";
import { errorMessage, request, scopeQuery } from "./shared/api";
import { readStored, storageKeys, writeStored } from "./shared/storage";
import type { ChatMessage, Theme } from "./shared/types";
import type { VisionRagSource } from "./features/tools/VisionRagTool";

export function useAppController() {
  const chat = useChat();
  const toasts = useToasts();
  useEffect(() => {
    if (chat.error) toasts.notify(chat.error, "error");
  }, [chat.error, toasts.notify]);
  const compactQuery = "(max-width: 768px), (max-width: 960px) and (max-height: 480px)";
  const [compact, setCompact] = useState(() => matchMedia(compactQuery).matches);
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !matchMedia(compactQuery).matches && readStored("sidebar_open", "true") !== "false",
  );
  useEffect(() => {
    if (!compact) writeStored("sidebar_open", String(sidebarOpen));
  }, [sidebarOpen, compact]);
  const [theme, setTheme] = useState<Theme>(() =>
    readStored(storageKeys.theme) === "light" ? "light" : "dark",
  );
  const [draft, setDraft] = useState("");
  const [knowledgeSearch, setKnowledgeSearch] = useState(false);
  const [settingsTab, setSettingsTab] = useState<string>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelSettingsRevision, setModelSettingsRevision] = useState(0);
  const [speechInventoryRevision, setSpeechInventoryRevision] = useState(0);
  const [visitedTools, setVisitedTools] = useState<ToolId[]>([]);
  const [tool, setTool] = useState<ToolId | null>(null);
  const toolOpenRevision = useRef(0);
  const [asrFile, setAsrFile] = useState<File>();
  const [visionSource, setVisionSource] = useState<VisionRagSource>();
  const [reasoning, setReasoning] = useState<{ id: string | number; text: string } | null>(null);
  const [confirmation, setConfirmation] = useState<{
    message: string;
    action: () => Promise<void>;
  } | null>(null);
  const lastSearchQuery = useRef("");
  const [searchWaiting, setSearchWaiting] = useState(false);
  const searchWait = useRef(createSearchWait(setSearchWaiting));
  function resolveSearch(answer: boolean) {
    searchWait.current.resolve(answer);
  }
  const [dragging, setDragging] = useState(false);
  const activeProfile = chat.profiles.find((item) => item.id === chat.profileId);
  const images = useAttachments(activeProfile, chat.sessionId, chat.setError);
  const canSend =
    Boolean(chat.profileId && (knowledgeSearch || chat.model)) && !chat.busy && !images.uploading;

  useEffect(() => {
    document.body.classList.toggle("theme-light", theme === "light");
    document.body.classList.toggle("theme-dark", theme === "dark");
    writeStored(storageKeys.theme, theme);
    return () => document.body.classList.remove("theme-light", "theme-dark");
  }, [theme]);
  useEffect(() => {
    searchWait.current.begin();
    setDraft("");
    setReasoning(null);
    setTool(null);
    return () => {
      searchWait.current.begin();
    };
  }, [chat.profileId, chat.sessionId]);
  useEffect(() => {
    const media = matchMedia(compactQuery);
    const update = () => {
      setCompact(media.matches);
      if (media.matches) setSidebarOpen(false);
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "b" &&
        !event.altKey &&
        !target?.closest("input,textarea,select,[contenteditable=true]")
      ) {
        event.preventDefault();
        setSidebarOpen((value) => !value);
        return;
      }
      if (event.key === "Escape") {
        if (sidebarOpen) document.getElementById("toggleSidebarButton")?.focus();
        setSidebarOpen(false);
        setDragging(false);
      }
    }
    const clearDrag = () => setDragging(false);
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", clearDrag);
    window.addEventListener("dragend", clearDrag);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", clearDrag);
      window.removeEventListener("dragend", clearDrag);
    };
  }, [sidebarOpen]);
  function openTool(value: ToolId) {
    toolOpenRevision.current++;
    setTool(value);
    if (value === "asr" || value === "tts")
      setVisitedTools((previous) => (previous.includes(value) ? previous : [...previous, value]));
  }
  function perform(action: () => Promise<unknown>) {
    void action().catch((error) => chat.setError(errorMessage(error)));
  }
  async function send(text = draft, clearComposer = true, onAccepted?: () => void) {
    if (chat.busy) return;
    if (images.uploading)
      throw new Error("Дождитесь загрузки изображений или удалите вложения с ошибкой.");
    if (text.trim() === "/mcp") {
      setSettingsTab("plugins");
      setSettingsOpen(true);
      setDraft("");
      return;
    }
    if (knowledgeSearch && images.items.length) {
      chat.setError("Поиск принимает только текст. Уберите изображения или отключите поиск.");
      return;
    }
    if (knowledgeSearch && text.length > 4000)
      throw new Error("Запрос поиска ограничен 4000 символами.");
    const value =
      text.trim() || (images.readyIds.length ? "Проанализируй прикреплённое изображение." : "");
    if (!value) return;
    if (knowledgeSearch) lastSearchQuery.current = value;
    const waitToken = knowledgeSearch ? searchWait.current.begin() : undefined;
    await chat.send(
      value,
      images.readyIds,
      knowledgeSearch,
      () => {
        images.clear();
        if (clearComposer) setDraft("");
        onAccepted?.();
      },
      {
        askContinue: () => searchWait.current.ask(waitToken!),
        onDone: () => searchWait.current.resolve(true, waitToken),
        onCancelled: () => {
          if (waitToken !== undefined && searchWait.current.isCurrent(waitToken)) setDraft(value);
        },
      },
    );
  }
  async function openReasoning(message: ChatMessage) {
    setReasoning({ id: message.id, text: message.live_reasoning || "Загрузка…" });
    if (["generating", "streaming"].includes(message.status ?? "")) return;
    const result = await request<{ reasoning: string }>(
      `/chat/messages/${encodeURIComponent(message.id)}/reasoning?${scopeQuery(chat.profileId, chat.sessionId)}`,
    );
    setReasoning((previous) =>
      previous?.id === message.id
        ? {
            id: message.id,
            text: result.reasoning || message.live_reasoning || "Reasoning отсутствует.",
          }
        : previous,
    );
  }
  async function selectModel(value: string) {
    chat.setModel(value);
    if (chat.sessionId)
      await request(
        `/sessions/${encodeURIComponent(chat.sessionId)}?${scopeQuery(chat.profileId)}`,
        { method: "PATCH", body: { model_name: value } },
      );
    const settings = activeProfile?.preferences?.settings as Record<string, unknown> | undefined;
    if (
      chat.profileId &&
      settings?.preload_model_on_manual_select &&
      !value.startsWith("__") &&
      chat.models.some((item) => item.name === value)
    ) {
      await request("/models/preload", {
        method: "POST",
        body: { model: value, profile_id: chat.profileId },
      });
      toasts.notify(`Модель ${value} предварительно загружена в Ollama.`);
    }
  }
  function exportMessage(message: ChatMessage, vision = false) {
    const source = vision
      ? (chat.messages
          .slice(0, chat.messages.indexOf(message))
          .reverse()
          .find((item) => item.role === "user") ?? message)
      : message;

    setVisionSource({
      messageId: Number(source.id),
      text: message.content,
      title:
        chat.sessions.find((session) => session.id === chat.sessionId)?.title || "Контекст чата",
      kind: vision ? "vision" : "chat",
    });
    openTool("vision");
  }
  const usageModel = chat.models.find((item) => item.name === chat.model);
  const usageThinking =
    usageModel && Object.hasOwn(usageModel, "thinking")
      ? usageModel.thinking
      : usageModel?.runtime?.thinking;
  const reasoningText = reasoning
    ? chat.messages.find((item) => item.id === reasoning.id)?.live_reasoning || reasoning.text
    : "";

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    if (!chat.busy && !knowledgeSearch) {
      const payload = classifyDrop(event.dataTransfer);
      if (payload.kind === "images") perform(() => images.add(payload.files));
      else if (payload.kind === "media")
        setConfirmation({
          message: "Для аудио и видео доступна транскрибация в ASR Studio. Открыть файл?",
          action: async () => {
            setAsrFile(payload.file);
            openTool("asr");
          },
        });
      else
        chat.setError(
          payload.kind === "multiple"
            ? "Перетащите несколько изображений либо один аудио/видеофайл."
            : "Этот тип файла пока не поддерживается.",
        );
    }
  }
  return {
    chat,
    toasts,
    compact,
    sidebarOpen,
    setSidebarOpen,
    theme,
    setTheme,
    draft,
    setDraft,
    knowledgeSearch,
    setKnowledgeSearch,
    settingsTab,
    setSettingsTab,
    settingsOpen,
    setSettingsOpen,
    modelSettingsRevision,
    setModelSettingsRevision,
    speechInventoryRevision,
    setSpeechInventoryRevision,
    visitedTools,
    tool,
    setTool,
    toolOpenRevision,
    asrFile,
    setAsrFile,
    visionSource,
    reasoning,
    setReasoning,
    confirmation,
    setConfirmation,
    lastSearchQuery,
    searchWaiting,
    searchWait,
    dragging,
    setDragging,
    handleDrop,
    activeProfile,
    images,
    canSend,
    usageThinking,
    reasoningText,
    resolveSearch,
    openTool,
    perform,
    send,
    openReasoning,
    selectModel,
    exportMessage,
  };
}
export type AppController = ReturnType<typeof useAppController>;
