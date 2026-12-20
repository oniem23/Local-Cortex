import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import studio from "./RagTools.module.css";
import fields from "../../components/Fields.module.css";
import { useEffect, useRef, useState } from "react";
import { request } from "../../shared/api";
import { errorMessage } from "./types";
export interface VisionRagSource {
  kind?: "chat" | "vision";
  messageId: number;
  text: string;
  title?: string;
}
export function VisionRagTool({
  profileId,
  sessionId,
  source,
  onSaved,
}: {
  profileId: number | null;
  sessionId: string | null;
  source?: VisionRagSource;
  onSaved?: () => void;
}) {
  const [title, setTitle] = useState(source?.title || ""),
    [text, setText] = useState(source?.text || ""),
    [status, setStatus] = useState("Проверьте текст перед сохранением."),
    [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const scope = `${profileId}:${sessionId}:${source?.kind}:${source?.messageId}`;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  useEffect(() => () => controller.current?.abort(), []);
  async function save() {
    if (!profileId || !sessionId || !source || !text.trim() || busy) return;
    const abort = new AbortController();
    controller.current = abort;
    const current = () => !abort.signal.aborted && scopeRef.current === scope;
    setBusy(true);
    try {
      await request(source.kind === "chat" ? "/rag/chat-contexts" : "/rag/vision-contexts", {
        method: "POST",
        signal: abort.signal,
        body: {
          profile_id: profileId,
          session_id: sessionId,
          message_id: source.messageId,
          title: title.trim(),
          text: text.trim(),
        },
      });
      if (!current()) return;
      setStatus("Текст сохранён в RAG.");
      onSaved?.();
    } catch (error) {
      if (current()) setStatus(errorMessage(error));
    } finally {
      if (current() && controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <div className={studio["react-tool-stack"]}>
      <p className={typography["subtle"]}>
        {source?.kind === "chat"
          ? "В RAG попадёт только отредактированный текст сообщения."
          : "В RAG попадёт только отредактированный текст. Изображение и локальный путь не индексируются."}
      </p>
      {!source && (
        <p className={typography["inline-status"]}>Откройте сохранение в RAG из сообщения.</p>
      )}
      <label className={fields["field"]}>
        <span className={fields["field__label"]}>Название</span>
        <input
          className={fields["field__control"]}
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className={fields["field"]}>
        <span className={fields["field__label"]}>Производный текст</span>
        <textarea
          className={studio["tool-textarea"]}
          rows={12}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <p className={typography["inline-status"]} role="status">
        {status}
      </p>
      <button
        data-control="button"
        className={controls["button"] + " " + controls["button--primary"]}
        disabled={busy || !profileId || !sessionId || !source || !text.trim()}
        onClick={() => void save()}
      >
        Сохранить в RAG
      </button>
    </div>
  );
}
