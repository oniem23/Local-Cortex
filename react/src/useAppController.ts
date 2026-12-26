import {
  createApplicationActions,
  type AppConfirmation,
  type AppReasoning,
} from "./applicationActions";
import type { ApplicationWorkspaceProps } from "./ApplicationWorkspace";
import type { ApplicationOverlaysProps } from "./ApplicationOverlays";
import type { ToolPreferences } from "./features/tools/types";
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
  const [reasoning, setReasoning] = useState<AppReasoning | null>(null);
  const [confirmation, setConfirmation] = useState<AppConfirmation | null>(null);
  const lastSearchQuery = useRef("");
  const [searchWaiting, setSearchWaiting] = useState(false);
  const searchWait = useRef(createSearchWait(setSearchWaiting));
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
  const actions = createApplicationActions({
    chat,
    images,
    toasts,
    compact,
    knowledgeSearch,
    tool,
    confirmation,
    searchWait,
    lastSearchQuery,
    toolOpenRevision,
    setSidebarOpen,
    setTheme,
    setDraft,
    setReasoning,
    setTool,
    setSettingsTab,
    setSettingsOpen,
    setConfirmation,
    setDragging,
    setSpeechInventoryRevision,
    setModelSettingsRevision,
    setAsrFile,
    perform,
    send,
    openReasoning,
    selectModel,
    openTool,
  });
  const scopeKey = `${chat.profileId}:${chat.sessionId}`;
  const workspace: ApplicationWorkspaceProps = {
    scopeKey,
    compact,
    sidebarOpen,
    dragging,
    sidebar: {
      open: sidebarOpen,
      profiles: chat.profiles,
      activeProfileId: chat.profileId,
      sessions: chat.sessions,
      activeSessionId: chat.sessionId,
      onToggle: actions.toggleSidebar,
      onProfileChange: chat.setProfileId,
      onSessionSelect: actions.selectSession,
      onNewChat: actions.newChat,
      onRename: actions.renameSession,
      onDelete: actions.deleteSession,
    },
    dock: { items: visitedTools, active: tool, onOpen: openTool },
    header: {
      title: chat.sessions.find((item) => item.id === chat.sessionId)?.title || "Новый чат",
      connectionStatus: chat.healthy === null ? "Проверка…" : chat.healthy ? "Онлайн" : "Нет связи",
      sidebarOpen,
      theme,
      models: chat.models,
      selectedModel: chat.model,
      busy: chat.busy,
      onModelChange: actions.selectModel,
      onRagOpen: actions.openRag,
      contextText: chat.transcript ? "Подключён transcript/context" : undefined,
      onClearContext: actions.clearContext,
      onSidebarToggle: actions.toggleSidebar,
      onThemeToggle: actions.toggleTheme,
      onSettingsOpen: actions.openSettings,
    },
    thinking: {
      profileId: chat.profileId,
      sessionId: chat.sessionId,
      model: chat.model,
      models: chat.models,
      refreshKey: modelSettingsRevision,
      showRouterThinking: Boolean(
        (activeProfile?.preferences?.settings as Record<string, unknown> | undefined)
          ?.show_router_thinking_toggle,
      ),
      onError: chat.setError,
    },
    messages: {
      messages: chat.messages,
      attachments: chat.attachments,
      waiting: chat.busy,
      onReasoning: actions.openReasoning,
      modelMissing:
        !knowledgeSearch &&
        (!chat.model || (!chat.models.length && chat.model !== "__local_calculator__")),
      onOpenModels: actions.openModels,
      onNotice: actions.notice,
      onExport: exportMessage,
      onRetry: actions.retry,
      onError: chat.setError,
    },
    composer: {
      draft,
      canSend,
      busy: chat.busy,
      attachments: images.items,
      knowledgeSearch,
      onDraftChange: setDraft,
      onSend: actions.send,
      onCancel: actions.cancel,
      onFiles: actions.addFiles,
      onRemoveAttachment: images.remove,
      onToolOpen: openTool,
      onKnowledgeSearchChange: setKnowledgeSearch,
    },
    usage: {
      profileId: chat.profileId,
      sessionId: chat.sessionId,
      busy: chat.busy,
      supportsThinking: Boolean(
        usageThinking?.values?.some((value) => value !== false && value !== "off"),
      ),
    },
    voiceRecorder: {
      compact: true,
      model: String(
        (activeProfile?.preferences?.chat as Record<string, unknown> | undefined)
          ?.dictation_model || "medium",
      ),
      promptPreset: String(
        (activeProfile?.preferences?.asr as Record<string, unknown> | undefined)?.prompt_preset ||
          "auto",
      ),
      profileId: chat.profileId,
      sessionId: chat.sessionId,
      disabled: chat.busy,
      onModelChanged: actions.refreshProfiles,
      onError: chat.setError,
      onTextReady: actions.appendText,
    },
    onBackdropClick: actions.closeSidebar,
    onDragOver: actions.dragOver,
    onDragLeave: actions.dragLeave,
    onDrop: handleDrop,
  };
  const overlays: ApplicationOverlaysProps = {
    scopeKey,
    settings: {
      initialTab: settingsTab,
      open: settingsOpen,
      onClose: actions.closeSettings,
      profileId: chat.profileId,
      sessionId: chat.sessionId,
      onProfilesChanged: actions.refreshProfiles,
      onModelsChanged: actions.modelsChanged,
      onModelSettingsChanged: actions.modelSettingsChanged,
      onProfileSelect: chat.setProfileId,
      onModelSelect: actions.selectModel,
      selectedModel: chat.model,
    },
    tools: {
      inventoryRevision: speechInventoryRevision,
      activeTool: tool,
      asrFile,
      onAsrFileConsumed: actions.asrFileConsumed,
      profileId: chat.profileId,
      sessionId: chat.sessionId,
      onClose: () => {
        if (tool === "asr" || tool === "tts")
          setVisitedTools((previous) => previous.filter((item) => item !== tool));
        actions.closeTool();
      },
      onMinimize: actions.closeTool,
      onTextReady: actions.acceptToolText,
      onSendText: canSend ? actions.sendToolText : undefined,
      preferences: activeProfile?.preferences as ToolPreferences | undefined,
      onPreferencesChanged: actions.refreshProfiles,
      latestAssistantText: chat.messages.filter((message) => message.role === "assistant").at(-1)
        ?.content,
      onContextSaved: chat.setTranscript,
      onContextDeleted: actions.contextDeleted,
      visionSource,
    },
    confirmation: {
      open: Boolean(confirmation),
      message: confirmation?.message || "",
      onClose: actions.dismissConfirmation,
      onConfirm: actions.confirm,
    },
    searchConfirmation: {
      open: searchWaiting,
      title: "Поиск ещё выполняется",
      message:
        "Поиск занимает больше времени, чем задано в настройках. Продолжить ожидание? Пока окно открыто, поиск продолжает работать.",
      confirmLabel: "Продолжить поиск",
      onConfirm: actions.continueSearch,
      onClose: actions.stopSearch,
    },
    toasts: { items: toasts.items, onDismiss: toasts.dismiss },
    embedding:
      chat.profileId === null
        ? null
        : {
            profileId: chat.profileId,
            enabled:
              !chat.busy &&
              !draft.trim() &&
              !confirmation &&
              !searchWaiting &&
              !settingsOpen &&
              !tool &&
              !reasoning,
            onOpen: actions.openRag,
            onError: chat.setError,
          },
    reasoning: reasoning ? { text: reasoningText, onClose: actions.closeReasoning } : null,
  };
  return { workspace, overlays };
}
export type AppController = ReturnType<typeof useAppController>;
