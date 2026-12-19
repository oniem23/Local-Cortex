import { useDialogKeyboard } from "../../shared/useDialogKeyboard";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { WindowShell } from "../../components";

export function Dialog({
  title,
  eyebrow,
  onClose,
  children,
  className = "",
  open = true,
  windowKey,
  backdropId,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  open?: boolean;
  windowKey?: string;
  backdropId?: string;
}) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useDialogKeyboard(panel, open, () => closeRef.current(), !windowKey);
  useLayoutEffect(() => {
    if (open && body.current) body.current.scrollTop = 0;
  }, [open, title, windowKey]);
  return (
    <WindowShell
      title={title}
      titleId={titleId}
      eyebrow={eyebrow}
      open={open}
      fullscreen={Boolean(windowKey)}
      app={Boolean(windowKey)}
      backdropId={backdropId}
      panelRef={panel}
      className={`${windowKey ? `react-${windowKey}-window` : ""} ${className}`}
      onClose={onClose}
      onMinimize={windowKey ? onClose : undefined}
    >
      <div
        ref={body}
        className={windowKey ? "react-tool-body" : "settings-panel__content"}
        style={windowKey ? { overflow: "auto", flex: 1, minHeight: 0 } : undefined}
      >
        {children}
      </div>
    </WindowShell>
  );
}
