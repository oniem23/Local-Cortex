import typography from "../shared/Typography.module.css";
import controls from "../shared/Controls.module.css";
import fields from "./Fields.module.css";
import styles from "./Sidebar.module.css";
import { SidebarPanel } from "./SidebarPanel";
import { Select } from "./Select";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ChatSession, Profile } from "../shared/types";
import { focusAdjacent, moveMenuFocus } from "../shared/menuKeyboard";
import { popupViewport } from "../shared/popupPosition";
interface SidebarProps {
  open: boolean;
  onToggle: () => void;
  toolDock?: ReactNode;
  profiles: readonly Profile[];
  activeProfileId: number | null;
  sessions: readonly ChatSession[];
  activeSessionId: string | null;
  onProfileChange: (id: number) => void;
  onSessionSelect: (id: string) => void;
  onNewChat: () => void;
  onRename: (id: string) => void;
  onDelete: (id: string) => void;
}
export function Sidebar({
  open,
  onToggle,
  toolDock,
  profiles,
  activeProfileId,
  sessions,
  activeSessionId,
  onProfileChange,
  onSessionSelect,
  onNewChat,
  onRename,
  onDelete,
}: SidebarProps) {
  const [context, setContext] = useState<{ id: string; x: number; y: number } | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  function closeContext(restoreFocus = false) {
    setContext(null);
    if (restoreFocus) returnFocus.current?.focus();
  }
  useEffect(() => {
    setContext(null);
  }, [activeProfileId, activeSessionId, open]);
  useEffect(() => {
    if (context && !sessions.some((session) => session.id === context.id)) setContext(null);
  }, [sessions, context]);
  useLayoutEffect(() => {
    if (!context || !menu.current) return;
    const rect = menu.current.getBoundingClientRect();
    const viewport = popupViewport();
    const x = Math.max(
      viewport.left + 8,
      Math.min(context.x, viewport.left + viewport.width - rect.width - 8),
    );
    const y = Math.max(
      viewport.top + 8,
      Math.min(context.y, viewport.top + viewport.height - rect.height - 8),
    );
    menu.current.style.left = `${x}px`;
    menu.current.style.top = `${y}px`;
    menuButton.current?.focus();
  }, [context]);
  useEffect(() => {
    if (!context) return;
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setContext(null);
    };
    const dismiss = (event: Event) => {
      if (
        event.type === "scroll" &&
        event.target instanceof Node &&
        menu.current?.contains(event.target)
      )
        return;
      closeContext(menu.current?.contains(document.activeElement));
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    const blurred = () => setContext(null);
    window.addEventListener("blur", blurred);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("blur", blurred);
    };
  }, [context]);
  return (
    <SidebarPanel
      variant="main"
      title="sidebar"
      collapsed={!open}
      onToggle={onToggle}
      className={`${styles.sidebar}${open ? ` ${styles["sidebar--open"]}` : ""}`}
      id="sidebar"
      aria-label="Список диалогов"
      inert={!open}
      aria-hidden={!open}
    >
      <div data-sidebar-header className={styles["sidebar__header"]}>
        <div>
          <p className={typography["eyebrow"]}>localCortex</p>
          <h1>Диалоги</h1>
        </div>
        <button
          className={controls["button"] + " " + controls["button--primary"]}
          type="button"
          onClick={onNewChat}
          disabled={!activeProfileId}
        >
          Новый чат
        </button>
      </div>
      <label className={fields["field"]}>
        <span className={fields["field__label"]}>Профиль</span>
        <Select
          className={fields["field__control"]}
          value={activeProfileId ?? ""}
          disabled={!profiles.length}
          onChange={(event) => onProfileChange(Number(event.target.value))}
        >
          <option value="" disabled>
            Выберите профиль
          </option>
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.name}
            </option>
          ))}
        </Select>
      </label>
      <div className={styles["session-list"]}>
        {!sessions.length && (
          <div className={styles["session-card"]}>
            <p className={typography["subtle"]}>Пока нет диалогов.</p>
          </div>
        )}
        {sessions.map((session) => (
          <article
            key={session.id}
            className={`${styles["session-card"]}${session.id === activeSessionId ? ` ${styles["session-card--active"]}` : ""}`}
            onContextMenu={(event) => {
              event.preventDefault();
              returnFocus.current = event.currentTarget.querySelector("button");
              const rect = event.currentTarget.getBoundingClientRect();
              setContext({
                id: session.id,
                x: event.clientX || rect.left,
                y: event.clientY || rect.bottom,
              });
            }}
            onKeyDown={(event) => {
              if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
                event.preventDefault();
                returnFocus.current = event.target as HTMLElement;
                const rect = event.currentTarget.getBoundingClientRect();
                setContext({ id: session.id, x: rect.left, y: rect.bottom });
              }
            }}
          >
            <div className={styles["session-card__top"]}>
              <div>
                <button
                  className={`${styles["session-card__title"]} ${styles.sessionTitleButton}`}
                  type="button"
                  aria-current={session.id === activeSessionId ? "true" : undefined}
                  onClick={() => onSessionSelect(session.id)}
                >
                  {session.title || "Новый чат"}
                </button>
                <p className={styles["session-card__meta"]}>
                  {[
                    session.model_name,
                    session.updated_at ? new Date(session.updated_at).toLocaleString() : "",
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              </div>
              <div className={styles["session-card__actions"]}>
                <button
                  className={styles["session-mini-button"]}
                  type="button"
                  onClick={() => onRename(session.id)}
                  aria-label="Переименовать чат"
                >
                  ✎
                </button>
                <button
                  className={styles["session-mini-button"]}
                  type="button"
                  onClick={() => onDelete(session.id)}
                  aria-label="Удалить чат"
                >
                  ✕
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {toolDock}
      {context &&
        createPortal(
          <div
            ref={menu}
            className={styles["session-context-menu"]}
            role="menu"
            aria-label="Действия с диалогом"
            style={{ left: context.x, top: context.y }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                closeContext(true);
              } else if (event.key === "Tab") {
                event.preventDefault();
                closeContext();
                focusAdjacent(returnFocus.current, event.shiftKey);
              } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
                event.preventDefault();
                moveMenuFocus(menu.current, event.key);
              }
            }}
          >
            <button
              ref={menuButton}
              className={styles["session-context-menu__item"]}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                const id = context.id;
                closeContext(true);
                onRename(id);
              }}
            >
              Переименовать
            </button>
          </div>,
          document.body,
        )}
    </SidebarPanel>
  );
}
