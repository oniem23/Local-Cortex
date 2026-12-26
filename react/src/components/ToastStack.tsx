import { Button } from "./Button";
import styles from "./ToastStack.module.css";
import { useCallback, useEffect, useRef, useState } from "react";
export type ToastTone = "info" | "success" | "warning" | "error";
export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  title: string;
}
const titles: Record<ToastTone, string> = {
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
    (message: string, tone: ToastTone = "info") => {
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
export type ToastsController = ReturnType<typeof useToasts>;
export interface ToastStackProps {
  items: Toast[];
  onDismiss: (id: number) => void;
}
export function ToastStack({ items, onDismiss }: ToastStackProps) {
  return (
    <div className={styles["toast-stack"]} aria-live="polite" aria-atomic="false">
      {items.map((item) => (
        <div key={item.id} className={`${styles.toast} ${styles[`toast--${item.tone}`]}`}>
          <span className={styles["toast__mark"]} aria-hidden="true" />
          <span className={styles["toast__content"]}>
            <strong className={styles["toast__title"]}>{item.title}</strong>
            <span className={styles["toast__message"]}>{item.message}</span>
          </span>
          <Button
            size="icon"
            className={styles["toast__close"]}
            type="button"
            aria-label="Закрыть уведомление"
            onClick={() => onDismiss(item.id)}
          >
            ×
          </Button>
        </div>
      ))}
    </div>
  );
}
