import { useEffect, useRef, useState } from "react";
import { ToastStack, useToasts } from "./components/ToastStack";
import { ChatUsage } from "./features/chat/ChatUsage";
import { Sidebar } from "./components/Sidebar";
import { ThinkingControl } from "./features/chat/ThinkingControl";
import { ChatHeader } from "./features/chat/ChatHeader";
import { ChatComposer } from "./features/chat/ChatComposer";
import { MessageList } from "./features/chat/MessageList";
import { useChat } from "./features/chat/useChat";
import { classifyDrop } from "./features/chat/fileDrop";
import { createSearchWait } from "./features/chat/searchWait";
import { useAttachments } from "./features/chat/useAttachments";
import { VoiceRecorder } from "./features/tools/VoiceRecorder";
import { ToolsWorkspace, type ToolId } from "./features/tools/ToolsWorkspace";
import { ConfirmDialog } from "./features/tools/ConfirmDialog";
import { EmbeddingSetupOffer } from "./features/tools/EmbeddingSetupOffer";
import { ReasoningDialog } from "./features/tools/ReasoningDialog";
import { SettingsDialog } from "./features/settings/SettingsDialog";
import { errorMessage, request, scopeQuery } from "./shared/api";
import { readStored, storageKeys, writeStored } from "./shared/storage";
import type { ChatMessage, Theme } from "./shared/types";
import type { ToolPreferences } from "./features/tools/types";
import type { VisionRagSource } from "./features/tools/VisionRagTool";

export function App() {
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

  return (
    <>
      <div className={`app-shell${sidebarOpen ? "" : " app-shell--sidebar-closed"}`}>
        <Sidebar
          onToggle={() => setSidebarOpen((open) => !open)}
          toolDock={
            visitedTools.length > 0 ? (
              <div className="tool-dock" role="navigation" aria-label="Инструменты">
                {visitedTools.map((id) => (
                  <button
                    key={id}
                    className={`tool-dock__item${tool !== id ? " tool-dock__item--minimized" : ""}`}
                    type="button"
                    aria-current={tool === id ? "true" : undefined}
                    onClick={() => openTool(id)}
                  >
                    <span className="tool-dock__title">
                      {
                        {
                          asr: "ASR Studio",
                          tts: "TTS Studio",
                          ocr: "OCR",
                          rag: "RAG",
                          vision: "В RAG",
                        }[id]
                      }
                    </span>
                    <span className="tool-dock__meta">
                      {tool === id ? "Открыто" : "Нажмите, чтобы открыть"}
                    </span>
                  </button>
                ))}
              </div>
            ) : null
          }
          open={sidebarOpen}
          profiles={chat.profiles}
          activeProfileId={chat.profileId}
          sessions={chat.sessions}
          activeSessionId={chat.sessionId}
          onProfileChange={chat.setProfileId}
          onSessionSelect={(id) => {
            chat.setSessionId(id);
            if (compact) setSidebarOpen(false);
          }}
          onNewChat={() => {
            searchWait.current.begin();
            images.clear(true);
            setDraft("");
            setReasoning(null);
            setTool(null);
            if (compact) setSidebarOpen(false);
            perform(chat.createSession);
          }}
          onRename={(id) => {
            const name = window.prompt(
              "Новое название чата",
              chat.sessions.find((item) => item.id === id)?.title || "Новый чат",
            );
            if (name?.trim()) perform(() => chat.renameSession(id, name));
          }}
          onDelete={(id) =>
            setConfirmation({
              message: "Удалить этот диалог и историю сообщений?",
              action: () => chat.deleteSession(id),
            })
          }
        />
        <div
          className="app-backdrop"
          hidden={!sidebarOpen || !compact}
          onClick={() => {
            setSidebarOpen(false);
            document.getElementById("toggleSidebarButton")?.focus();
          }}
        />
        <main
          className="chat-shell"
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes("Files")) {
              event.preventDefault();
              setDragging(true);
            }
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
              setDragging(false);
          }}
          onDrop={(event) => {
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
          }}
        >
          <ChatHeader
            title={chat.sessions.find((item) => item.id === chat.sessionId)?.title || "Новый чат"}
            connectionStatus={
              chat.healthy === null ? "Проверка…" : chat.healthy ? "Онлайн" : "Нет связи"
            }
            sidebarOpen={sidebarOpen}
            theme={theme}
            thinkingControl={
              <ThinkingControl
                profileId={chat.profileId}
                sessionId={chat.sessionId}
                model={chat.model}
                models={chat.models}
                refreshKey={modelSettingsRevision}
                showRouterThinking={Boolean(
                  (activeProfile?.preferences?.settings as Record<string, unknown> | undefined)
                    ?.show_router_thinking_toggle,
                )}
                onError={chat.setError}
              />
            }
            models={chat.models}
            selectedModel={chat.model}
            busy={chat.busy}
            onModelChange={(value) => perform(() => selectModel(value))}
            onRagOpen={() => openTool("rag")}
            contextText={chat.transcript ? "Подключён transcript/context" : undefined}
            onClearContext={() =>
              setConfirmation({
                message: "Удалить подключённый context?",
                action: chat.clearTranscript,
              })
            }
            onSidebarToggle={() => setSidebarOpen((open) => !open)}
            onThemeToggle={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
            onSettingsOpen={() => {
              setSettingsTab(undefined);
              setSettingsOpen(true);
            }}
          />
          <MessageList
            key={`${chat.profileId}:${chat.sessionId}`}
            messages={chat.messages}
            attachments={chat.attachments}
            waiting={chat.busy}
            onReasoning={(message) => perform(() => openReasoning(message))}
            modelMissing={
              !knowledgeSearch &&
              (!chat.model || (!chat.models.length && chat.model !== "__local_calculator__"))
            }
            onOpenModels={() => {
              setSettingsTab("models");
              setSettingsOpen(true);
            }}
            onNotice={(message) => toasts.notify(message, "success")}
            onExport={exportMessage}
            onRetry={(message) => {
              const index = chat.messages.indexOf(message);
              const previous = chat.messages
                .slice(0, index)
                .reverse()
                .find((item) => item.role === "user");
              if (previous) perform(() => send(previous.content, false));
            }}
            onError={chat.setError}
          />
          <ChatComposer
            usage={
              <ChatUsage
                profileId={chat.profileId}
                sessionId={chat.sessionId}
                busy={chat.busy}
                supportsThinking={Boolean(
                  usageThinking?.values?.some((value) => value !== false && value !== "off"),
                )}
              />
            }
            draft={draft}
            canSend={canSend}
            busy={chat.busy}
            attachments={images.items}
            knowledgeSearch={knowledgeSearch}
            onDraftChange={setDraft}
            onSend={() => perform(() => send())}
            onCancel={() =>
              perform(async () => {
                const waitToken = searchWait.current.token();
                await chat.cancel();
                if (knowledgeSearch && searchWait.current.isCurrent(waitToken))
                  setDraft(lastSearchQuery.current);
              })
            }
            onFiles={(files) => perform(() => images.add(files))}
            onRemoveAttachment={images.remove}
            onToolOpen={openTool}
            onKnowledgeSearchChange={setKnowledgeSearch}
            voiceRecorder={
              <VoiceRecorder
                key={`${chat.profileId}:${chat.sessionId}`}
                compact
                model={String(
                  (activeProfile?.preferences?.chat as Record<string, unknown> | undefined)
                    ?.dictation_model || "medium",
                )}
                promptPreset={String(
                  (activeProfile?.preferences?.asr as Record<string, unknown> | undefined)
                    ?.prompt_preset || "auto",
                )}
                profileId={chat.profileId}
                sessionId={chat.sessionId}
                disabled={chat.busy}
                onModelChanged={() => perform(chat.refreshProfiles)}
                onError={chat.setError}
                onTextReady={(text) =>
                  setDraft((previous) => [previous, text].filter(Boolean).join("\n"))
                }
              />
            }
          />
          <div className="footer-status" aria-hidden="true" />
          {dragging && (
            <div className="drop-zone-overlay">
              <div className="drop-zone-overlay__card">
                <p className="drop-zone-overlay__eyebrow">Drag & Drop</p>
                <h3 className="drop-zone-overlay__title">Отпустите файл сюда</h3>
                <p className="drop-zone-overlay__meta">
                  Несколько изображений PNG, JPEG, WebP либо один аудио/видеофайл
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
      <SettingsDialog
        initialTab={settingsTab}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profileId={chat.profileId}
        sessionId={chat.sessionId}
        onProfilesChanged={() => perform(chat.refreshProfiles)}
        onModelsChanged={(kind = "chat") => {
          if (kind === "chat") perform(chat.refreshModels);
          else setSpeechInventoryRevision((value) => value + 1);
        }}
        onModelSettingsChanged={() => setModelSettingsRevision((value) => value + 1)}
        onProfileSelect={chat.setProfileId}
        onModelSelect={(value) => perform(() => selectModel(value))}
        selectedModel={chat.model}
      />
      <ToolsWorkspace
        inventoryRevision={speechInventoryRevision}
        key={`${chat.profileId}:${chat.sessionId}`}
        activeTool={tool}
        asrFile={asrFile}
        onAsrFileConsumed={() => setAsrFile(undefined)}
        profileId={chat.profileId}
        sessionId={chat.sessionId}
        onClose={() => setTool(null)}
        onTextReady={(text) => {
          setDraft((previous) => [previous, text].filter(Boolean).join("\n"));
          setTool(null);
        }}
        onSendText={
          canSend
            ? (text) => {
                const source = tool;
                const opening = toolOpenRevision.current;
                perform(() =>
                  send(text, true, () =>
                    setTool((current) =>
                      current === source && opening === toolOpenRevision.current ? null : current,
                    ),
                  ),
                );
              }
            : undefined
        }
        preferences={activeProfile?.preferences as ToolPreferences | undefined}
        onPreferencesChanged={() => perform(chat.refreshProfiles)}
        latestAssistantText={
          chat.messages.filter((message) => message.role === "assistant").at(-1)?.content
        }
        onContextSaved={chat.setTranscript}
        onContextDeleted={(sourceId) =>
          chat.setTranscript((current) =>
            current && sourceId === `transcript:${current.id}` ? null : current,
          )
        }
        visionSource={visionSource}
      />
      <ConfirmDialog
        open={Boolean(confirmation)}
        message={confirmation?.message || ""}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          const action = confirmation?.action;
          setConfirmation(null);
          if (action) perform(action);
        }}
      />
      <ConfirmDialog
        open={searchWaiting}
        title="Поиск ещё выполняется"
        message="Поиск занимает больше времени, чем задано в настройках. Продолжить ожидание? Пока окно открыто, поиск продолжает работать."
        confirmLabel="Продолжить поиск"
        onConfirm={() => resolveSearch(true)}
        onClose={() => resolveSearch(false)}
      />
      <ToastStack items={toasts.items} onDismiss={toasts.dismiss} />
      {chat.profileId !== null && (
        <EmbeddingSetupOffer
          key={chat.profileId}
          profileId={chat.profileId}
          enabled={
            !chat.busy &&
            !draft.trim() &&
            !confirmation &&
            !searchWaiting &&
            !settingsOpen &&
            !tool &&
            !reasoning
          }
          onOpen={() => openTool("rag")}
          onError={chat.setError}
        />
      )}
      {reasoning && <ReasoningDialog text={reasoningText} onClose={() => setReasoning(null)} />}
    </>
  );
}
