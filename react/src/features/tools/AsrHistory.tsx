import studio from "./Studio.module.css";
import historyStyles from "./AsrHistory.module.css";
import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import { useState } from "react";
import type { ToolTranscript } from "./AsrTool";
export function AsrHistory({
  items,
  selectedId,
  busy,
  onSelect,
  onRename,
  onDelete,
}: {
  items: ToolTranscript[];
  selectedId?: number;
  busy: boolean;
  onSelect: (item: ToolTranscript) => void;
  onRename: (item: ToolTranscript) => void;
  onDelete: (item: ToolTranscript) => void;
}) {
  const [menuId, setMenuId] = useState<number | null>(null);
  return (
    <div className={studio["tool-history"]}>
      {!items.length && <p className={typography["subtle"]}>Записей нет или ничего не найдено.</p>}
      {items.map((item) => (
        <article
          key={item.id}
          className={`${studio["tool-history__item"]}${selectedId === item.id ? ` ${studio["tool-history__item--active"]}` : ""}`}
          onContextMenu={(event) => {
            event.preventDefault();
            setMenuId(item.id);
          }}
        >
          <button
            className={studio["tool-history__content"]}
            title={item.name || "Транскрипт"}
            disabled={busy}
            onClick={() => {
              setMenuId(null);
              onSelect(item);
            }}
          >
            <span className={studio["tool-history__title"]}>{item.name || "Транскрипт"}</span>
            <span className={studio["tool-history__meta"]}>
              {[
                item.language,
                item.updated_at || item.created_at
                  ? new Date(item.updated_at || item.created_at!).toLocaleString()
                  : "",
              ]
                .filter(Boolean)
                .join(" • ")}
            </span>
            <span className={historyStyles.preview}>
              {(item.summary || item.content || "Нет превью").replace(/<[^>]*>/g, "")}
            </span>
          </button>
          <button
            className={studio["tool-history__delete"]}
            disabled={busy}
            aria-label={`Действия: ${item.name}`}
            aria-expanded={menuId === item.id}
            onClick={() => setMenuId((previous) => (previous === item.id ? null : item.id))}
          >
            ⋯
          </button>
          {menuId === item.id && (
            <div
              data-control="button-row"
              className={controls["button-row"] + " " + historyStyles.actions}
              aria-label="Действия с транскриптом"
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  setMenuId(null);
                }
              }}
            >
              <button
                data-control="button"
                className={controls["button"] + " " + controls["button--ghost"]}
                disabled={busy}
                onClick={() => {
                  setMenuId(null);
                  onRename(item);
                }}
              >
                Переименовать
              </button>
              <button
                data-control="button"
                className={controls["button"] + " " + controls["button--ghost"]}
                disabled={busy}
                onClick={() => {
                  setMenuId(null);
                  onDelete(item);
                }}
              >
                Удалить
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
