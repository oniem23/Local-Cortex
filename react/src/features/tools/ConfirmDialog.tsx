import controls from "../../shared/Controls.module.css";
import studio from "./ToolDialogs.module.css";
import { Dialog } from "./Dialog";
export interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}
export function ConfirmDialog({
  open,
  title = "Продолжить действие?",
  message,
  confirmLabel = "Продолжить",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <Dialog
      title={title}
      eyebrow="Подтверждение"
      onClose={onClose}
      className={studio["settings-panel--confirm"]}
    >
      <p className={studio["confirm-message"]}>{message}</p>
      <div
        data-control="button-row"
        className={controls["button-row"] + " " + studio[controls["button-row--end"]]}
      >
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          onClick={onClose}
        >
          Отмена
        </button>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--primary"]}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
