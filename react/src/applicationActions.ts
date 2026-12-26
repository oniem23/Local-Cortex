import type { Dispatch, DragEvent, RefObject, SetStateAction } from "react";
import type { useChat } from "./features/chat/useChat";
import type { useAttachments } from "./features/chat/useAttachments";
import type { useToasts } from "./components/ToastStack";
import type { createSearchWait } from "./features/chat/searchWait";
import type { ToolId } from "./features/tools/types";
import type { ChatMessage, Theme } from "./shared/types";

export interface AppConfirmation {
  message: string;
  action: () => Promise<void>;
}
export interface AppReasoning {
  id: string | number;
  text: string;
}
interface ActionContext {
  chat: ReturnType<typeof useChat>;
  images: ReturnType<typeof useAttachments>;
  toasts: ReturnType<typeof useToasts>;
  compact: boolean;
  knowledgeSearch: boolean;
  tool: ToolId | null;
  confirmation: AppConfirmation | null;
  searchWait: RefObject<ReturnType<typeof createSearchWait>>;
  lastSearchQuery: RefObject<string>;
  toolOpenRevision: RefObject<number>;
  setSidebarOpen: Dispatch<SetStateAction<boolean>>;
  setTheme: Dispatch<SetStateAction<Theme>>;
  setDraft: Dispatch<SetStateAction<string>>;
  setReasoning: Dispatch<SetStateAction<AppReasoning | null>>;
  setTool: Dispatch<SetStateAction<ToolId | null>>;
  setSettingsTab: Dispatch<SetStateAction<string | undefined>>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  setConfirmation: Dispatch<SetStateAction<AppConfirmation | null>>;
  setDragging: Dispatch<SetStateAction<boolean>>;
  setSpeechInventoryRevision: Dispatch<SetStateAction<number>>;
  setModelSettingsRevision: Dispatch<SetStateAction<number>>;
  setAsrFile: Dispatch<SetStateAction<File | undefined>>;
  perform(action: () => Promise<unknown>): void;
  send(text?: string, clearComposer?: boolean, onAccepted?: () => void): Promise<void>;
  openReasoning(message: ChatMessage): Promise<void>;
  selectModel(model: string): Promise<void>;
  openTool(tool: ToolId): void;
}

/** Commands capture this render's scope; asynchronous acceptance retains its opening token. */
export function createApplicationActions(context: ActionContext) {
  const { chat, images, toasts, perform } = context;
  function toggleSidebar() {
    context.setSidebarOpen((open) => !open);
  }
  function closeSidebar() {
    context.setSidebarOpen(false);
    document.getElementById("toggleSidebarButton")?.focus();
  }
  function selectSession(id: string) {
    chat.setSessionId(id);
    if (context.compact) context.setSidebarOpen(false);
  }
  function newChat() {
    context.searchWait.current.begin();
    images.clear(true);
    context.setDraft("");
    context.setReasoning(null);
    context.setTool(null);
    if (context.compact) context.setSidebarOpen(false);
    perform(chat.createSession);
  }
  function renameSession(id: string) {
    const name = window.prompt(
      "Новое название чата",
      chat.sessions.find((item) => item.id === id)?.title || "Новый чат",
    );
    if (name?.trim()) perform(() => chat.renameSession(id, name));
  }
  function deleteSession(id: string) {
    context.setConfirmation({
      message: "Удалить этот диалог и историю сообщений?",
      action: () => chat.deleteSession(id),
    });
  }
  function clearContext() {
    context.setConfirmation({
      message: "Удалить подключённый context?",
      action: chat.clearTranscript,
    });
  }
  function openSettings() {
    context.setSettingsTab(undefined);
    context.setSettingsOpen(true);
  }
  function openModels() {
    context.setSettingsTab("models");
    context.setSettingsOpen(true);
  }
  function closeSettings() {
    context.setSettingsOpen(false);
  }
  function openRag() {
    context.openTool("rag");
  }
  function toggleTheme() {
    context.setTheme((theme) => (theme === "dark" ? "light" : "dark"));
  }
  function selectModel(model: string) {
    perform(() => context.selectModel(model));
  }
  function openReasoning(message: ChatMessage) {
    perform(() => context.openReasoning(message));
  }
  function closeReasoning() {
    context.setReasoning(null);
  }
  function notice(message: string) {
    toasts.notify(message, "success");
  }
  function retry(message: ChatMessage) {
    const index = chat.messages.indexOf(message);
    const previous = chat.messages
      .slice(0, index)
      .reverse()
      .find((item) => item.role === "user");
    if (previous) perform(() => context.send(previous.content, false));
  }
  function send() {
    perform(() => context.send());
  }
  function cancel() {
    perform(async () => {
      const token = context.searchWait.current.token();
      await chat.cancel();
      if (context.knowledgeSearch && context.searchWait.current.isCurrent(token))
        context.setDraft(context.lastSearchQuery.current);
    });
  }
  function addFiles(files: File[]) {
    perform(() => images.add(files));
  }
  function appendText(text: string) {
    context.setDraft((previous) => [previous, text].filter(Boolean).join("\n"));
  }
  function acceptToolText(text: string) {
    appendText(text);
    context.setTool(null);
  }
  function sendToolText(text: string) {
    const source = context.tool;
    const opening = context.toolOpenRevision.current;
    perform(() =>
      context.send(text, true, () =>
        context.setTool((current) =>
          current === source && opening === context.toolOpenRevision.current ? null : current,
        ),
      ),
    );
  }
  function refreshProfiles() {
    perform(chat.refreshProfiles);
  }
  function modelsChanged(kind: "chat" | "asr" | "tts" = "chat") {
    if (kind === "chat") perform(chat.refreshModels);
    else context.setSpeechInventoryRevision((revision) => revision + 1);
  }
  function modelSettingsChanged() {
    context.setModelSettingsRevision((revision) => revision + 1);
  }
  function asrFileConsumed() {
    context.setAsrFile(undefined);
  }
  function closeTool() {
    context.setTool(null);
  }
  function contextDeleted(sourceId: string) {
    chat.setTranscript((current) =>
      current && sourceId === `transcript:${current.id}` ? null : current,
    );
  }
  function dismissConfirmation() {
    context.setConfirmation(null);
  }
  function confirm() {
    const action = context.confirmation?.action;
    context.setConfirmation(null);
    if (action) perform(action);
  }
  function continueSearch() {
    context.searchWait.current.resolve(true);
  }
  function stopSearch() {
    context.searchWait.current.resolve(false);
  }
  function dragOver(event: DragEvent<HTMLElement>) {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      context.setDragging(true);
    }
  }
  function dragLeave(event: DragEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
      context.setDragging(false);
  }
  return {
    toggleSidebar,
    closeSidebar,
    selectSession,
    newChat,
    renameSession,
    deleteSession,
    clearContext,
    openSettings,
    openModels,
    closeSettings,
    openRag,
    toggleTheme,
    selectModel,
    openReasoning,
    closeReasoning,
    notice,
    retry,
    send,
    cancel,
    addFiles,
    appendText,
    acceptToolText,
    sendToolText,
    refreshProfiles,
    modelsChanged,
    modelSettingsChanged,
    asrFileConsumed,
    closeTool,
    contextDeleted,
    dismissConfirmation,
    confirm,
    continueSearch,
    stopSearch,
    dragOver,
    dragLeave,
  };
}
