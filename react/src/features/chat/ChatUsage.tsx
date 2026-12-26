import styles from "./ChatUsage.module.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { request, scopeQuery } from "../../shared/api";
import { createPortal } from "react-dom";
import { popupPosition, popupViewport } from "../../shared/popupPosition";
interface Usage {
  totals?: {
    requests?: number;
    input_tokens?: number | null;
    output_tokens?: number | null;
    thinking_tokens?: number | null;
  };
  context?: { used_tokens?: number | null; limit_tokens?: number | null };
}
const count = (value: number | null | undefined) =>
  value === null || value === undefined
    ? "Нет данных"
    : new Intl.NumberFormat("ru-RU").format(value);
export function ChatUsage({
  profileId,
  sessionId,
  busy,
  supportsThinking = false,
}: {
  profileId: number | null;
  sessionId: string | null;
  busy: boolean;
  supportsThinking?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties>({ visibility: "hidden" });
  useEffect(() => {
    if (!open || !root.current) return;
    const update = () => {
      const rect = root.current?.getBoundingClientRect();
      if (rect) setPosition(popupPosition(rect, popupViewport(), 280, 240));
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
  }, [open]);
  useEffect(() => {
    setOpen(false);
    setData(null);
    setError("");
  }, [profileId, sessionId]);
  useEffect(() => {
    const controller = new AbortController();
    if (!profileId || !sessionId) {
      setData({ totals: { requests: 0 }, context: { used_tokens: 0 } });
      return;
    }
    let loading = false;
    const refresh = () =>
      loading
        ? Promise.resolve()
        : ((loading = true),
          request<Usage>(`/analytics/usage?${scopeQuery(profileId, sessionId)}`, {
            signal: controller.signal,
          })
            .then((result) => {
              if (controller.signal.aborted) return;
              setData(result);
              setError("");
            })
            .catch(() => {
              if (!controller.signal.aborted) setError("Статистика временно недоступна.");
            })
            .finally(() => {
              loading = false;
            }));
    void refresh();
    const timer = busy ? setInterval(() => void refresh(), 5000) : null;
    return () => {
      controller.abort();
      if (timer) clearInterval(timer);
    };
  }, [profileId, sessionId, busy]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const used = data?.context?.used_tokens ?? (data?.totals?.requests ? null : 0);
  const limit = data?.context?.limit_tokens;
  const progress = limit && used !== null ? Math.min(100, Math.max(0, (used / limit) * 100)) : 0;
  return (
    <div
      ref={root}
      className={styles.usage}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        className={styles.trigger}
        type="button"
        aria-label="Токены и контекст чата"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
      >
        <span
          className={styles.chart}
          aria-hidden="true"
          style={{ "--context-progress": `${progress}%` } as CSSProperties}
        />
      </button>
      {open &&
        createPortal(
          <div className={styles.popover} style={position} role="status">
            {error ||
              (!data ? (
                "Загрузка статистики…"
              ) : (
                <>
                  Контекст: {count(used)} / {count(limit)}
                  <br />
                  Токены входящие:{" "}
                  {count(data.totals?.input_tokens ?? (data.totals?.requests ? null : 0))}
                  <br />
                  Токены исходящие:{" "}
                  {count(data.totals?.output_tokens ?? (data.totals?.requests ? null : 0))}
                  {supportsThinking && (
                    <>
                      <br />
                      Thinking: {count(data.totals?.thinking_tokens)}
                    </>
                  )}
                </>
              ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
