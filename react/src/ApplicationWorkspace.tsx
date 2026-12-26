import type { ComponentProps, DragEventHandler } from "react";
import styles from "./ApplicationWorkspace.module.css";
import { Sidebar } from "./components/Sidebar";
import { ToolDock } from "./features/tools/ToolDock";
import { ChatHeader } from "./features/chat/ChatHeader";
import { ThinkingControl } from "./features/chat/ThinkingControl";
import { MessageList } from "./features/chat/MessageList";
import { ChatComposer } from "./features/chat/ChatComposer";
import { ChatUsage } from "./features/chat/ChatUsage";
import { VoiceRecorder } from "./features/tools/VoiceRecorder";

export interface ApplicationWorkspaceProps {
  scopeKey: string;
  compact: boolean;
  sidebarOpen: boolean;
  dragging: boolean;
  sidebar: Omit<ComponentProps<typeof Sidebar>, "toolDock">;
  dock: ComponentProps<typeof ToolDock>;
  header: Omit<ComponentProps<typeof ChatHeader>, "thinkingControl">;
  thinking: ComponentProps<typeof ThinkingControl>;
  messages: ComponentProps<typeof MessageList>;
  composer: Omit<ComponentProps<typeof ChatComposer>, "usage" | "voiceRecorder">;
  usage: ComponentProps<typeof ChatUsage>;
  voiceRecorder: ComponentProps<typeof VoiceRecorder>;
  onBackdropClick(): void;
  onDragOver: DragEventHandler<HTMLElement>;
  onDragLeave: DragEventHandler<HTMLElement>;
  onDrop: DragEventHandler<HTMLElement>;
}

/** Presentation only: application commands and state come from the controller. */
export function ApplicationWorkspace(props: ApplicationWorkspaceProps) {
  return (
    <div
      data-sidebar-closed={!props.sidebarOpen}
      className={`${styles["app-shell"]}${props.sidebarOpen ? "" : ` ${styles["app-shell--sidebar-closed"]}`}`}
    >
      <Sidebar {...props.sidebar} toolDock={<ToolDock {...props.dock} />} />
      <div
        className={styles["app-backdrop"]}
        hidden={!props.sidebarOpen || !props.compact}
        onClick={props.onBackdropClick}
      />
      <main
        className={styles["chat-shell"]}
        onDragOver={props.onDragOver}
        onDragLeave={props.onDragLeave}
        onDrop={props.onDrop}
      >
        <ChatHeader {...props.header} thinkingControl={<ThinkingControl {...props.thinking} />} />
        <MessageList key={props.scopeKey} {...props.messages} />
        <ChatComposer
          {...props.composer}
          usage={<ChatUsage {...props.usage} />}
          voiceRecorder={<VoiceRecorder key={props.scopeKey} {...props.voiceRecorder} />}
        />
        <div className={styles["footer-status"]} aria-hidden="true" />
        {props.dragging && (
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
  );
}
