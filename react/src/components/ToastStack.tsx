import { useCallback, useEffect, useRef, useState } from "react";
type Tone = "info" | "success" | "warning" | "error";
interface Toast {
  id: number;
  message: string;
  tone: Tone;
  title: string;
}
const titles: Record<Tone, string> = {
  info: "Статус",
  success: "Готово",
  warning: "Внимание",
  error: "Ошибка",
};
export function useToasts() {
  const [items, setItems] = useState<Toast[]>([]);
  const sequence = useRef(0);
  const last = useRef({ key: "", at: 0 });
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((previous) => previous.filter((item) => item.id !== id));
  }, []);
  const notify = useCallback(
    (message: string, tone: Tone = "info") => {
      if (!message) return;
      const key = `${tone}:${message}`,
        now = Date.now();
      if (last.current.key === key && now - last.current.at < 8000) return;
      last.current = { key, at: now };
      const id = ++sequence.current;
      setItems((previous) => [...previous.slice(-1), { id, message, tone, title: titles[tone] }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), tone === "error" ? 4200 : tone === "warning" ? 3400 : 2800),
      );
    },
    [dismiss],
  );
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      timers.current.clear();
    },
    [],
  );
  return { items, notify, dismiss };
}
export function ToastStack({
  items,
  onDismiss,
}: {
  items: Toast[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {items.map((item) => (
        <div key={item.id} className={`toast toast--${item.tone}`}>
          <span className="toast__mark" aria-hidden="true" />
          <span className="toast__content">
            <strong className="toast__title">{item.title}</strong>
            <span className="toast__message">{item.message}</span>
          </span>
          <button
            className="toast__close"
            type="button"
            aria-label="Закрыть уведомление"
            onClick={() => onDismiss(item.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
