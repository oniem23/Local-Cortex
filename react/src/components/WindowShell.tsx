import type { ReactNode, Ref } from "react";

export interface WindowShellProps {
  title: string;
  titleId: string;
  eyebrow?: string;
  open?: boolean;
  fullscreen?: boolean;
  app?: boolean;
  backdropId?: string;
  className?: string;
  panelRef?: Ref<HTMLElement>;
  onClose(): void;
  onMinimize?: () => void;
  children: ReactNode;
}
/** Presentation shell. Visibility, task lifetime and keyboard policy belong to the caller. */
export function WindowShell({
  title,
  titleId,
  eyebrow,
  open = true,
  fullscreen = false,
  app = false,
  backdropId,
  className = "",
  panelRef,
  onClose,
  onMinimize,
  children,
}: WindowShellProps) {
  return (
    <div
      id={backdropId}
      hidden={!open}
      className={`modal-backdrop${app ? " react-tool-backdrop" : ""}`}
      onMouseDown={(event) => {
        if (!app && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={!app}
        aria-labelledby={titleId}
        className={`${app ? "tool-window react-tool-window" : "settings-panel"}${fullscreen ? " ui-window--fullscreen" : ""} ${className}`}
        style={
          fullscreen
            ? {
                position: "fixed",
                inset: 0,
                width: "100vw",
                height: "100dvh",
                maxWidth: "none",
                maxHeight: "none",
                borderRadius: 0,
                display: "flex",
                flexDirection: "column",
              }
            : undefined
        }
      >
        <header className={app ? "tool-window__header" : "settings-panel__header"}>
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h3 id={titleId}>{title}</h3>
          </div>
          <div className="tool-window__actions">
            {onMinimize && (
              <button type="button" className="button button--ghost" onClick={onMinimize}>
                Свернуть
              </button>
            )}
            <button type="button" className="button button--ghost" onClick={onClose}>
              Закрыть
            </button>
          </div>
        </header>
        {children}
      </section>
    </div>
  );
}
