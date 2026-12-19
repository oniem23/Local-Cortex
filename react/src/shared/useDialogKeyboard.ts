import { useEffect, useRef, type RefObject } from "react";
export function useDialogKeyboard(
  panel: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
  modal = true,
) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const dialogs = Array.from(
        document.querySelectorAll<HTMLElement>('[role="dialog"],dialog[open]'),
      ).filter((node) => !node.hidden && node.getClientRects().length > 0);
      if (dialogs.at(-1) !== panel.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close.current();
        return;
      }
      if (event.key !== "Tab" || !modal) return;
      const nodes = panel.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]',
      );
      const visible = Array.from(nodes || []).filter(
        (node) => !node.hidden && node.tabIndex >= 0 && node.getClientRects().length > 0,
      );
      const first = visible[0],
        last = visible.at(-1);
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === panel.current)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      if (previous?.isConnected) previous.focus();
    };
  }, [open, modal, panel]);
}
