import shellStyles from "../../components/WindowShell.module.css";
import panelStyles from "../settings/SettingsPanel.module.css";
import { useDialogKeyboard } from "../../shared/useDialogKeyboard";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { WindowShell } from "../../components";

export function Dialog({
  title,
  eyebrow,
  onClose,
  onMinimize,
  children,
  className = "",
  open = true,
  windowKey,
  backdropId,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  onMinimize?: () => void;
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
      windowKind={windowKey}
      backdropId={backdropId}
      panelRef={panel}
      className={className}
      onClose={onClose}
      onMinimize={windowKey ? onMinimize : undefined}
    >
      <div
        ref={body}
        data-window-content
        className={
          windowKey ? shellStyles["react-tool-body"] : panelStyles["settings-panel__content"]
        }
      >
        {children}
      </div>
    </WindowShell>
  );
}
