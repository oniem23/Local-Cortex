import styles from "./ApplicationView.module.css";
import { ToolDock } from "./features/tools/ToolDock";
import { ToastStack } from "./components/ToastStack";
import { ChatUsage } from "./features/chat/ChatUsage";
import { Sidebar } from "./components/Sidebar";
import { ThinkingControl } from "./features/chat/ThinkingControl";
import { ChatHeader } from "./features/chat/ChatHeader";
import { ChatComposer } from "./features/chat/ChatComposer";
import { MessageList } from "./features/chat/MessageList";
import { VoiceRecorder } from "./features/tools/VoiceRecorder";
import { ToolsWorkspace } from "./features/tools/ToolsWorkspace";
import { ConfirmDialog } from "./features/tools/ConfirmDialog";
import { EmbeddingSetupOffer } from "./features/tools/EmbeddingSetupOffer";
import { ReasoningDialog } from "./features/tools/ReasoningDialog";
import { SettingsDialog } from "./features/settings/SettingsDialog";
import type { ToolPreferences } from "./features/tools/types";
import type { AppController } from "./useAppController";

export function ApplicationView({ controller }: { controller: AppController }) {
  const {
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
  } = controller;
  return (
    <>
      <div
        data-sidebar-closed={!sidebarOpen}
        className={`${styles["app-shell"]}${sidebarOpen ? "" : ` ${styles["app-shell--sidebar-closed"]}`}`}
      >
        <Sidebar
          onToggle={() => setSidebarOpen((open) => !open)}
          toolDock={<ToolDock items={visitedTools} active={tool} onOpen={openTool} />}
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
          className={styles["app-backdrop"]}
          hidden={!sidebarOpen || !compact}
          onClick={() => {
            setSidebarOpen(false);
            document.getElementById("toggleSidebarButton")?.focus();
          }}
        />
        <main
          className={styles["chat-shell"]}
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
          onDrop={handleDrop}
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
          <div className={styles["footer-status"]} aria-hidden="true" />
          {dragging && (
            <div className={styles["drop-zone-overlay"]}>
              <div className={styles["drop-zone-overlay__card"]}>
                <p className={styles["drop-zone-overlay__eyebrow"]}>Drag & Drop</p>
                <h3 className={styles["drop-zone-overlay__title"]}>Отпустите файл сюда</h3>
                <p className={styles["drop-zone-overlay__meta"]}>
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
