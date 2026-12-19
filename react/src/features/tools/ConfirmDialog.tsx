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
      className="settings-panel--confirm"
    >
      <p className="confirm-message">{message}</p>
      <div className="button-row button-row--end">
        <button className="button button--ghost" onClick={onClose}>
          Отмена
        </button>
        <button className="button button--primary" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
