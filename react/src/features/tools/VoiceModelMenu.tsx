import studio from "./VoiceModelMenu.module.css";
import typography from "../../shared/Typography.module.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { request } from "../../shared/api";
import { focusAdjacent, menuItems, moveMenuFocus } from "../../shared/menuKeyboard";
import { popupPosition, popupViewport } from "../../shared/popupPosition";
import { errorMessage } from "./types";
export function VoiceModelMenu({
  model,
  position,
  onSelect,
  onClose,
}: {
  model: string;
  position: { x: number; y: number };
  onSelect: (model: string) => void;
  onClose: () => void;
}) {
  const [models, setModels] = useState<{ name: string; installed: boolean }[]>([]);
  const [status, setStatus] = useState("Загружаю модели…");
  const menu = useRef<HTMLDivElement>(null),
    closeRef = useRef(onClose);
  const returnFocus = useRef<HTMLElement | null>(null);
  closeRef.current = onClose;
  useEffect(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    menu.current?.focus();
    const abort = new AbortController();
    void request<{ models?: string[]; items?: { name: string; installed?: boolean }[] }>(
      "/whisper/models",
      { signal: abort.signal },
    )
      .then((data) => {
        if (abort.signal.aborted) return;
        const available = data.items || [];
        setModels(
          (data.models || available.map((item) => item.name)).map((name) => ({
            name,
            installed: available.find((item) => item.name === name)?.installed || false,
          })),
        );
        setStatus("");
      })
      .catch((error) => {
        if (!abort.signal.aborted) setStatus(errorMessage(error));
      });
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) closeRef.current();
    };
    const dismiss = (event: Event) => {
      if (
        event.type === "scroll" &&
        event.target instanceof Node &&
        menu.current?.contains(event.target)
      )
        return;
      if (menu.current?.contains(document.activeElement)) returnFocus.current?.focus();
      closeRef.current();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    const blurred = () => closeRef.current();
    window.addEventListener("blur", blurred);
    return () => {
      abort.abort();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("blur", blurred);
    };
  }, []);
  useLayoutEffect(() => {
    const items = menuItems(menu.current);
    (items.find((item) => item.getAttribute("aria-checked") === "true") || items[0])?.focus();
  }, [models]);
  return createPortal(
    <div
      ref={menu}
      className={studio["voice-model-menu"]}
      role="menu"
      tabIndex={-1}
      aria-label="Модель диктовки чата"
      style={popupPosition(
        { left: position.x, top: position.y, bottom: position.y, width: 0 },
        popupViewport(),
        280,
        340,
      )}
      onKeyDown={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          moveMenuFocus(menu.current, event.key);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          returnFocus.current?.focus();
          onClose();
        } else if (event.key === "Tab") {
          event.preventDefault();
          onClose();
          focusAdjacent(returnFocus.current, event.shiftKey);
        }
      }}
    >
      <div className={studio["voice-model-menu__header"]}>Модель диктовки чата</div>
      {status && (
        <p className={typography["inline-status"]} role="status">
          {status}
        </p>
      )}
      {models.map((item) => (
        <button
          key={item.name}
          className={`${studio["voice-model-menu__item"]}${item.name === model ? ` ${studio["voice-model-menu__item--active"]}` : ""}`}
          type="button"
          role="menuitemradio"
          tabIndex={-1}
          aria-checked={item.name === model}
          onClick={() => {
            returnFocus.current?.focus();
            onSelect(item.name);
          }}
        >
          <span className={studio["voice-model-menu__name"]}>{item.name}</span>
          <span className={studio["voice-model-menu__meta"]}>
            {item.installed ? "Загружена" : "Не загружена"}
          </span>
        </button>
      ))}
      <p className={studio["voice-model-menu__hint"]}>
        Это влияет только на диктовку в чате. ASR Studio использует отдельную модель.
      </p>
    </div>,
    document.body,
  );
}
