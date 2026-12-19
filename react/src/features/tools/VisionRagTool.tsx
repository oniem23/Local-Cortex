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
    <div className="react-tool-stack">
      <p className="subtle">
        {source?.kind === "chat"
          ? "В RAG попадёт только отредактированный текст сообщения."
          : "В RAG попадёт только отредактированный текст. Изображение и локальный путь не индексируются."}
      </p>
      {!source && <p className="inline-status">Откройте сохранение в RAG из сообщения.</p>}
      <label className="field">
        <span className="field__label">Название</span>
        <input
          className="field__control"
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="field">
        <span className="field__label">Производный текст</span>
        <textarea
          className="tool-textarea"
          rows={12}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <p className="inline-status" role="status">
        {status}
      </p>
      <button
        className="button button--primary"
        disabled={busy || !profileId || !sessionId || !source || !text.trim()}
        onClick={() => void save()}
      >
        Сохранить в RAG
      </button>
    </div>
  );
}
