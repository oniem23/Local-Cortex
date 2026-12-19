import { Dialog } from "./Dialog";
export function ReasoningDialog({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <Dialog
      title="Reasoning ответа"
      eyebrow="localCortex"
      onClose={onClose}
      className="settings-panel--compact reasoning-dialog"
    >
      <pre className="reasoning-dialog__content" tabIndex={0}>
        {text}
      </pre>
      <p className="inline-status">Внутреннее рассуждение хранится отдельно от ответа.</p>
    </Dialog>
  );
}
