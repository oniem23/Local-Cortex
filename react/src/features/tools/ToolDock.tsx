import styles from "./ToolDock.module.css";
import type { ToolId } from "./types";
const titles: Record<ToolId, string> = {
  asr: "ASR Studio",
  tts: "TTS Studio",
  ocr: "OCR",
  rag: "RAG",
  vision: "В RAG",
};
export function ToolDock({
  items,
  active,
  onOpen,
}: {
  items: readonly ToolId[];
  active: ToolId | null;
  onOpen(id: ToolId): void;
}) {
  if (!items.length) return null;
  return (
    <div className={styles["tool-dock"]} role="navigation" aria-label="Инструменты">
      {items.map((id) => (
        <button
          key={id}
          className={`${styles["tool-dock__item"]}${active !== id ? ` ${styles["tool-dock__item--minimized"]}` : ""}`}
          type="button"
          aria-current={active === id ? "true" : undefined}
          onClick={() => onOpen(id)}
        >
          <span className={styles["tool-dock__title"]}>{titles[id]}</span>
          <span className={styles["tool-dock__meta"]}>
            {active === id ? "Открыто" : "Нажмите, чтобы открыть"}
          </span>
        </button>
      ))}
    </div>
  );
}
