import { Button } from "../../components/Button";
import styles from "./ChatComposer.module.css";
import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { popupPosition, popupViewport, samePosition } from "../../shared/popupPosition";
import { focusAdjacent, menuItems, moveMenuFocus } from "../../shared/menuKeyboard";
import type { ComposerAttachment } from "./useAttachments";

interface ChatComposerProps {
  draft: string;
  canSend: boolean;
  busy: boolean;
  attachments: ComposerAttachment[];
  knowledgeSearch: boolean;
  voiceRecorder: ReactNode;
  usage: ReactNode;
  onDraftChange: (draft: string) => void;
  onSend: () => void;
  onCancel: () => void;
  onFiles: (files: File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onToolOpen: (tool: "ocr" | "asr" | "tts") => void;
  onKnowledgeSearchChange: (value: boolean) => void;
}
export function ChatComposer({
  draft,
  canSend,
  busy,
  attachments,
  knowledgeSearch,
  voiceRecorder,
  usage,
  onDraftChange,
  onSend,
  onCancel,
  onFiles,
  onRemoveAttachment,
  onToolOpen,
  onKnowledgeSearchChange,
}: ChatComposerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const edge = useRef<"first" | "last">("first");
  const pendingFocus = useRef(false);
  const [position, setPosition] = useState<CSSProperties>({
    position: "fixed",
    visibility: "hidden",
  });
  const closeMenu = (restore = false) => {
    setMenuOpen(false);
    if (restore) trigger.current?.focus();
  };
  const openMenu = (nextEdge: "first" | "last") => {
    edge.current = nextEdge;
    if (menuOpen) {
      const items = menuItems(popup.current);
      (nextEdge === "last" ? items.at(-1) : items[0])?.focus();
      return;
    }
    pendingFocus.current = true;
    setPosition({ position: "fixed", visibility: "hidden" });
    setMenuOpen(true);
  };
  useLayoutEffect(() => {
    if (!menuOpen) return;
    const update = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const next = popupPosition(rect, popupViewport(), 260, 360);
      setPosition((previous) => (samePosition(previous, next) ? previous : next));
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [menuOpen]);
  useLayoutEffect(() => {
    if (!menuOpen || position.visibility !== "visible" || !pendingFocus.current) return;
    const items = menuItems(popup.current);
    (edge.current === "last" ? items.at(-1) : items[0])?.focus();
    pendingFocus.current = false;
  }, [menuOpen, position]);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: Event) => {
      if (
        !menu.current?.contains(event.target as Node) &&
        !popup.current?.contains(event.target as Node)
      )
        setMenuOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    const dismiss = () => setMenuOpen(false);
    window.addEventListener("blur", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("blur", dismiss);
    };
  }, [menuOpen]);
  useEffect(() => {
    if (!textarea.current) return;
    textarea.current.style.height = "auto";
    textarea.current.style.height = `${Math.min(220, textarea.current.scrollHeight)}px`;
  }, [draft]);
  const submitLabel = busy ? "Стоп" : knowledgeSearch ? "Найти" : "Отправить";
  return (
    <form
      className={styles["composer"]}
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) onCancel();
        else if (canSend && (draft.trim() || attachments.length)) onSend();
      }}
    >
      {attachments.length > 0 && (
        <div
          className={styles["composer-attachments"]}
          role="list"
          aria-label="Изображения к сообщению"
          aria-live="polite"
        >
          {attachments.map((item) => (
            <article
              key={item.localId}
              className={styles["composer-attachment"]}
              data-status={item.status}
              role="listitem"
            >
              <img className={styles["composer-attachment__preview"]} src={item.preview} alt="" />
              <div className={styles["composer-attachment__body"]}>
                <span className={styles["composer-attachment__name"]}>{item.name}</span>
                <span className={styles["composer-attachment__status"]}>
                  {item.status === "ready"
                    ? "Готово"
                    : item.status === "error"
                      ? item.error
                      : "Загрузка…"}
                </span>
              </div>
              <Button
                size="icon"
                className={styles["composer-attachment__remove"]}
                type="button"
                aria-label={`Удалить изображение ${item.name}`}
                disabled={busy}
                onClick={() => onRemoveAttachment(item.localId)}
              >
                ×
              </Button>
            </article>
          ))}
        </div>
      )}
      <div className={styles["composer__tools"]}>
        <div ref={menu} className={styles["composer-menu"]}>
          <button
            ref={trigger}
            className={styles["composer-menu__trigger"]}
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            aria-label="Открыть меню действий"
            onClick={() => {
              if (menuOpen) closeMenu(true);
              else openMenu("first");
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                openMenu(event.key === "ArrowUp" ? "last" : "first");
              }
            }}
          >
            <span aria-hidden="true">+</span>
          </button>
          {menuOpen &&
            createPortal(
              <div
                ref={popup}
                id={menuId}
                className={styles["composer-menu__dropdown"] + " " + styles["react-composer-menu"]}
                role="menu"
                aria-label="Приложения и действия"
                style={position}
                onKeyDown={(event) => {
                  if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
                    event.preventDefault();
                    moveMenuFocus(popup.current, event.key);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    closeMenu(true);
                  } else if (event.key === "Tab") {
                    event.preventDefault();
                    closeMenu();
                    focusAdjacent(trigger.current, event.shiftKey);
                  }
                }}
              >
                <button
                  className={styles["composer-menu__item"]}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  disabled={busy || knowledgeSearch}
                  onClick={() => {
                    closeMenu(true);
                    fileInput.current?.click();
                  }}
                >
                  Изображение
                </button>
                {(
                  [
                    ["ocr", "Фото в текст (OCR)"],
                    ["asr", "Транскрибировать"],
                    ["tts", "Озвучить"],
                  ] as const
                ).map(([tool, title]) => (
                  <button
                    key={tool}
                    className={styles["composer-menu__item"]}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    onClick={() => {
                      closeMenu(true);
                      onToolOpen(tool);
                    }}
                  >
                    {title}
                  </button>
                ))}
                <button
                  className={styles["composer-menu__item"]}
                  type="button"
                  role="menuitemcheckbox"
                  tabIndex={-1}
                  aria-checked={knowledgeSearch}
                  disabled={busy || attachments.length > 0}
                  onClick={() => {
                    closeMenu(true);
                    onKnowledgeSearchChange(!knowledgeSearch);
                  }}
                >
                  Поиск по базе: {knowledgeSearch ? "включён" : "выключен"}
                </button>
              </div>,
              document.body,
            )}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          onChange={(event) => {
            onFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>
      <div
        data-knowledge-search={knowledgeSearch || undefined}
        className={`${styles["composer__input-wrap"]}${knowledgeSearch ? ` ${styles["composer__input-wrap--knowledge-search"]}` : ""}`}
      >
        <textarea
          ref={textarea}
          rows={1}
          aria-label="Сообщение"
          placeholder={knowledgeSearch ? "Поиск по базе…" : "Напишите сообщение…"}
          value={draft}
          disabled={busy}
          onChange={(event) => onDraftChange(event.target.value)}
          onPaste={(event) => {
            const files = Array.from(event.clipboardData.files);
            if (files.length && !busy && !knowledgeSearch) {
              event.preventDefault();
              onFiles(files);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (!busy && canSend && (draft.trim() || attachments.length)) onSend();
            }
          }}
        />
        {usage}
        {voiceRecorder}
      </div>
      <Button
        variant="primary"
        className={`${styles["send-button"]}${busy ? ` ${styles["send-button--stopping"]}` : ""}`}
        type="submit"
        aria-label={submitLabel}
        disabled={!busy && (!canSend || (!draft.trim() && !attachments.length))}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
