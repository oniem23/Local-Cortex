import { Button } from "../../components/Button";
import typography from "../../shared/Typography.module.css";
import styles from "./MessageList.module.css";
import { useEffect, useRef, useState } from "react";
import { useTypewriter } from "./useTypewriter";
import { copyText } from "../../shared/clipboard";
import { formatRichMessage } from "../../shared/richText";
import type { ChatAttachment, ChatMessage } from "../../shared/types";
interface MessageListProps {
  messages: readonly ChatMessage[];
  attachments: readonly ChatAttachment[];
  waiting: boolean;
  onReasoning: (message: ChatMessage) => void;
  onExport: (message: ChatMessage, vision?: boolean) => void;
  onNotice: (message: string) => void;
  modelMissing: boolean;
  onOpenModels: () => void;
  onRetry: (message: ChatMessage) => void;
  onError: (message: string) => void;
}
function WaitingDots() {
  return (
    <span className={styles["message-waiting-dots"]} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <span key={index} className={styles["message-waiting-dots__dot"]} />
      ))}
    </span>
  );
}
function RichMessage({
  text,
  active = false,
  interrupted = false,
  onError,
}: {
  text: string;
  active?: boolean;
  interrupted?: boolean;
  onError: (message: string) => void;
}) {
  const displayed = useTypewriter(text, active, interrupted);
  const blocks: string[] = [];
  const html = formatRichMessage(displayed, {
    registerCodeBlock: (code: string) => blocks.push(code) - 1,
  });
  return (
    <div
      className={styles["message-card__body"]}
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(event) => {
        const button = (event.target as HTMLElement).closest<HTMLElement>("[data-code-copy-index]");
        if (!button) return;
        const code = blocks[Number(button.dataset.codeCopyIndex)];
        if (code !== undefined)
          void copyText(code).catch(() => onError("Не удалось скопировать код."));
      }}
    />
  );
}
export function MessageList({
  messages,
  attachments,
  waiting,
  onReasoning,
  onExport,
  onNotice,
  modelMissing,
  onOpenModels,
  onRetry,
  onError,
}: MessageListProps) {
  const scroll = useRef<HTMLElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const lastTop = useRef(0);
  const touchY = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  function scrollIntent(direction: number) {
    const element = scroll.current;
    if (!element) return;
    if (direction < 0) pinned.current = false;
    else if (direction > 0) {
      const remaining = element.scrollHeight - element.scrollTop - element.clientHeight;
      if (remaining <= Math.max(2, direction)) pinned.current = true;
    }
  }
  function jumpToEnd() {
    const element = scroll.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    lastTop.current = element.scrollTop;
    setShowJump(false);
  }
  const [showJump, setShowJump] = useState(false);
  useEffect(() => {
    if (pinned.current) jumpToEnd();
  }, [messages, waiting]);
  useEffect(() => {
    const resize = new ResizeObserver(() => {
      if (pinned.current) jumpToEnd();
      else if (scroll.current)
        setShowJump(
          scroll.current.scrollHeight - scroll.current.scrollTop - scroll.current.clientHeight > 24,
        );
    });
    if (list.current) resize.observe(list.current);
    return () => resize.disconnect();
  }, []);
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.closest("input,textarea,select,[contenteditable=true],[role=dialog]")
      )
        return;
      if (target !== document.body && !scroll.current?.contains(target)) return;
      if (
        ["ArrowUp", "PageUp", "Home"].includes(event.key) ||
        (event.key === " " && event.shiftKey)
      )
        scrollIntent(-1);
      else if (event.key === "End") {
        event.preventDefault();
        pinned.current = true;
        jumpToEnd();
      } else if (["ArrowDown", "PageDown", " "].includes(event.key))
        scrollIntent(event.key === "ArrowDown" ? 40 : scroll.current?.clientHeight || 0);
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, []);
  const last = messages.at(-1);
  const pendingWaiting = waiting && last?.role === "user";
  return (
    <>
      <section
        ref={scroll}
        className={styles["message-scroll"]}
        aria-label="Сообщения чата"
        onWheelCapture={(event) => {
          const unit =
            event.deltaMode === 1
              ? 16
              : event.deltaMode === 2
                ? event.currentTarget.clientHeight
                : 1;
          scrollIntent(event.deltaY * unit);
        }}
        onTouchStart={(event) => {
          touchY.current = event.touches[0]?.clientY ?? null;
        }}
        onTouchMoveCapture={(event) => {
          const next = event.touches[0]?.clientY;
          if (next !== undefined && touchY.current !== null) scrollIntent(touchY.current - next);
          touchY.current = next ?? null;
        }}
        onTouchEnd={() => {
          touchY.current = null;
        }}
        onScroll={() => {
          const element = scroll.current;
          if (!element) return;
          const remaining = element.scrollHeight - element.scrollTop - element.clientHeight;
          if (element.scrollTop < lastTop.current) pinned.current = false;
          else if (element.scrollTop > lastTop.current && remaining <= 2) pinned.current = true;
          lastTop.current = element.scrollTop;
          setShowJump(remaining > 24);
        }}
      >
        {modelMissing && (
          <div className={styles["chat-model-notice"]}>
            <div>
              <strong>Нет доступной модели.</strong>
              <span>Выберите установленную модель или загрузите её в настройках.</span>
            </div>
            <Button data-control="button" variant="primary" type="button" onClick={onOpenModels}>
              Открыть настройки
            </Button>
          </div>
        )}
        {!messages.length && (
          <div className={styles["empty-state"]}>
            <div className={styles["empty-state__card"]}>
              <p className={typography["eyebrow"]}>Локальный чат</p>
              <h3>Только диалог и ответы</h3>
              <p>
                Выберите существующий чат или начните новый. Фото, аудио и видео можно прикрепить
                через меню <code>+</code> возле поля ввода.
              </p>
            </div>
          </div>
        )}
        <div ref={list} className={styles["message-list"]}>
          {messages.map((storedMessage, index) => {
            const blockedTransport =
              storedMessage.role === "assistant" &&
              storedMessage.model !== "knowledge_search" &&
              /\[(?:END_)?LOCALCORTEX_DATA_ENVELOPE/.test(storedMessage.content);
            const message = blockedTransport
              ? {
                  ...storedMessage,
                  content: "",
                  status: "failed",
                  error: "Модель вернула служебный формат вместо ответа. Повторите запрос.",
                }
              : storedMessage;
            const user = messages
              .slice(0, index)
              .reverse()
              .find((item) => item.role === "user");
            const hasVisionSource =
              message.role === "assistant" &&
              user &&
              attachments.some((image) => String(image.message_id) === String(user.id));
            const exportable =
              message.role !== "system" &&
              (message.role !== "assistant" || (message.status ?? "completed") === "completed") &&
              !!message.content &&
              !String(message.id).startsWith("pending-");
            const images = attachments.filter(
              (item) => String(item.message_id) === String(message.id),
            );
            const active =
              message.role === "assistant" &&
              [
                "queued",
                "preparing",
                "analyzing",
                "loading_model",
                "generating",
                "streaming",
                "cancelling",
              ].includes(message.status ?? "");
            const showDots =
              active &&
              !message.content.trim() &&
              !message.has_reasoning &&
              !message.live_reasoning?.trim();
            return (
              <div
                key={message.id}
                className={`${styles["message-row"]} ${styles[`message-row--${message.role}`] || ""} ${styles[`message-row--status-${message.status ?? "completed"}`] || ""}${showDots ? ` ${styles["message-row--waiting"]}` : ""}`}
              >
                <article className={styles["message-card"]}>
                  <div className={styles["message-card__top"]}>
                    <span className={styles["message-card__author-group"]}>
                      <span className={styles["message-card__author"]}>
                        {message.role === "user"
                          ? "Вы"
                          : message.role === "assistant"
                            ? message.model === "knowledge_search"
                              ? "База знаний"
                              : "localCortex"
                            : "Система"}
                      </span>
                      {(message.has_reasoning || message.live_reasoning) && (
                        <Button
                          size="compact"
                          className={styles["message-reasoning-button"]}
                          type="button"
                          onClick={() => onReasoning(message)}
                          aria-label="Открыть reasoning ответа"
                        >
                          &gt;_
                        </Button>
                      )}
                    </span>
                    <span className={styles["message-card__top-meta"]}>
                      <span className={styles["message-card__time"]}>
                        {message.created_at ? new Date(message.created_at).toLocaleString() : ""}
                      </span>
                      {message.status && !["completed"].includes(message.status) && (
                        <span className={styles["message-status-badge"]}>
                          {(
                            {
                              queued: "В очереди",
                              preparing: "Подготовка",
                              analyzing: "Анализ изображения",
                              loading_model: "Загрузка модели",
                              cancelling: "Остановка",
                              generating: "Генерация",
                              streaming: "Генерирует",
                              failed: "Ошибка",
                              cancelled: "Остановлено",
                            } as Record<string, string>
                          )[message.status] || message.status}
                        </span>
                      )}
                    </span>
                  </div>
                  {!!images.length && (
                    <div
                      className={styles["message-attachments"]}
                      role="list"
                      aria-label="Прикреплённые изображения"
                    >
                      {images.map((image) => (
                        <a
                          key={image.id}
                          className={styles["message-attachment"]}
                          role="listitem"
                          href={image.media_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={image.thumbnail_url || image.media_url}
                            alt={image.original_name || "Изображение"}
                          />
                          <span>{image.original_name}</span>
                        </a>
                      ))}
                    </div>
                  )}
                  {showDots ? (
                    <div className={styles["message-card__body"]}>
                      <WaitingDots />
                    </div>
                  ) : (
                    <RichMessage
                      text={message.content}
                      active={active}
                      interrupted={["failed", "cancelled"].includes(message.status ?? "")}
                      onError={onError}
                    />
                  )}
                  {active && !showDots && (
                    <span
                      className={styles["message-streaming-indicator"]}
                      aria-label="Генерирует ответ"
                    />
                  )}
                  {message.role === "assistant" &&
                    message.status === "failed" &&
                    !message.error && (
                      <p
                        className={
                          styles["message-status-text"] + " " + styles["message-status-text--error"]
                        }
                      >
                        Не удалось получить ответ.
                      </p>
                    )}
                  {message.error && (
                    <p
                      className={
                        styles["message-status-text"] + " " + styles["message-status-text--error"]
                      }
                    >
                      {message.error}
                    </p>
                  )}
                  <div className={styles["message-card__actions"]}>
                    <Button
                      size="compact"
                      className={styles["message-copy-button"]}
                      type="button"
                      disabled={!message.content}
                      onClick={() => {
                        void copyText(message.content)
                          .then(() => onNotice("Сообщение скопировано"))
                          .catch(() => onError("Не удалось скопировать сообщение."));
                      }}
                    >
                      Копировать
                    </Button>
                    <Button
                      size="compact"
                      className={styles["message-copy-button"]}
                      type="button"
                      disabled={!exportable}
                      onClick={() => onExport(message)}
                    >
                      Добавить в RAG
                    </Button>
                    {hasVisionSource && (
                      <Button
                        size="compact"
                        className={styles["message-copy-button"]}
                        type="button"
                        disabled={!exportable}
                        onClick={() => onExport(message, true)}
                      >
                        Vision в RAG
                      </Button>
                    )}
                    {message.role === "assistant" &&
                      ["failed", "cancelled"].includes(message.status ?? "") && (
                        <Button
                          size="compact"
                          className={styles["message-copy-button"]}
                          type="button"
                          disabled={waiting}
                          onClick={() => onRetry(storedMessage)}
                        >
                          Повторить
                        </Button>
                      )}
                  </div>
                </article>
              </div>
            );
          })}
          {pendingWaiting && (
            <div
              className={
                styles["message-row"] +
                " " +
                styles["message-row--assistant"] +
                " " +
                styles["message-row--waiting"]
              }
            >
              <article className={styles["message-card"]}>
                <div className={styles["message-card__top"]}>
                  <span className={styles["message-card__author"]}>localCortex</span>
                </div>
                <div className={styles["message-card__body"]}>
                  <WaitingDots />
                </div>
              </article>
            </div>
          )}
        </div>
        <span
          className={styles["chat-waiting-status"]}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {waiting ? "Ожидание ответа…" : ""}
        </span>
        <div ref={end} className={styles["message-scroll-end"]} aria-hidden="true" />
      </section>
      <Button
        size="icon"
        className={styles["scroll-jump"]}
        type="button"
        hidden={!showJump}
        aria-label="Перейти к последнему сообщению"
        onClick={() => {
          pinned.current = true;
          jumpToEnd();
        }}
      >
        ↓
      </Button>
    </>
  );
}
