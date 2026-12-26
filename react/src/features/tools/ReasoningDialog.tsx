import typography from "../../shared/Typography.module.css";
import studio from "./ToolDialogs.module.css";
import { Dialog } from "./Dialog";
export function ReasoningDialog({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <Dialog
      title="Reasoning ответа"
      eyebrow="localCortex"
      onClose={onClose}
      className={studio["settings-panel--compact"]}
    >
      <pre className={studio["reasoning-dialog__content"]} tabIndex={0}>
        {text}
      </pre>
      <p className={typography["inline-status"]}>
        Внутреннее рассуждение хранится отдельно от ответа.
      </p>
    </Dialog>
  );
}
