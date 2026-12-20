import typography from "../shared/Typography.module.css";
import panelStyles from "../features/settings/SettingsPanel.module.css";
import styles from "./WindowShell.module.css";
import { Button } from "./Button";
import type { ReactNode, Ref } from "react";

export interface WindowShellProps {
  title: string;
  titleId: string;
  eyebrow?: string;
  open?: boolean;
  fullscreen?: boolean;
  app?: boolean;
  windowKind?: string;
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
  windowKind,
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
      className={`${styles["modal-backdrop"]}${app ? ` ${styles["react-tool-backdrop"]}` : ""}`}
      onMouseDown={(event) => {
        if (!app && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panelRef}
        data-window-kind={windowKind}
        data-window-shell-app={app || undefined}
        tabIndex={-1}
        role="dialog"
        aria-modal={!app}
        aria-labelledby={titleId}
        className={`${app ? `${styles["tool-window"]} ${styles["react-tool-window"]}` : panelStyles["settings-panel"]}${fullscreen ? ` ${styles.fullscreen}` : ""} ${className}`}
      >
        <header
          className={app ? styles["tool-window__header"] : panelStyles["settings-panel__header"]}
        >
          <div>
            {eyebrow && <p className={typography["eyebrow"]}>{eyebrow}</p>}
            <h3 id={titleId}>{title}</h3>
          </div>
          <div data-window-actions className={styles["tool-window__actions"]}>
            {onMinimize && (
              <Button size={app ? "compact" : "regular"} onClick={onMinimize}>
                Свернуть
              </Button>
            )}
            <Button size={app ? "compact" : "regular"} onClick={onClose}>
              Закрыть
            </Button>
          </div>
        </header>
        {children}
      </section>
    </div>
  );
}
