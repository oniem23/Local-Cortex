import typography from "../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import studio from "./OcrTool.module.css";
import fields from "../../components/Fields.module.css";
import { FilePicker } from "../../components/FilePicker";
import { useRef, useState, useEffect } from "react";
import { request } from "../../shared/api";
import { errorMessage, type TextToolProps } from "./types";
export function OcrTool({ onTextReady, onSendText }: TextToolProps) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("Выберите изображение для распознавания.");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function stopWaiting() {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setStatus("Ожидание остановлено. Серверное распознавание может продолжаться.");
  }
  async function extract(file?: File) {
    if (!file || busy) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setText("");
    setFileName(file.name);
    setStatus(`Распознаю ${file.name}…`);
    try {
      const body = new FormData();
      body.append("file", file);
      const data = await request<{ text?: string; file_name?: string }>("/ocr/extract", {
        method: "POST",
        body,
        signal: abort.signal,
      });
      if (abort.signal.aborted) return;
      const extracted = (data.text || "").trim();
      setText(extracted);
      setFileName(data.file_name || file.name);
      setStatus(
        extracted
          ? "Текст извлечён. Можно редактировать и вставлять в чат."
          : "OCR не нашёл текст на изображении.",
      );
    } catch (error) {
      if (!abort.signal.aborted) setStatus(errorMessage(error));
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        if (!abort.signal.aborted) setBusy(false);
      }
    }
  }
  return (
    <div className={studio["ocr-panel__content"]}>
      <label className={fields["field"]}>
        <span className={fields["field__label"]}>Изображение</span>
        <FilePicker
          buttonLabel="Выбрать изображение"
          accept="image/*"
          disabled={busy}
          onChange={(event) => {
            void extract(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      {fileName && <p className={typography["subtle"]}>Файл: {fileName}</p>}
      <p className={typography["inline-status"]} role="status">
        {status}
      </p>
      <label className={studio["ocr-editor"]}>
        <span className={fields["field__label"]}>Текст OCR</span>
        <textarea
          className={studio["tool-textarea"]}
          rows={12}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div data-control="button-row" className={controls["button-row"]}>
        {busy && (
          <button
            data-control="button"
            className={controls["button"] + " " + controls["button--ghost"]}
            onClick={stopWaiting}
          >
            Прекратить ожидание
          </button>
        )}
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--primary"]}
          disabled={busy || !text.trim() || !onTextReady}
          onClick={() => onTextReady?.(text.trim())}
        >
          Вставить в промпт
        </button>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={busy || !text.trim() || !onSendText}
          onClick={() => onSendText?.(text.trim())}
        >
          Отправить в чат
        </button>
        <button
          data-control="button"
          className={controls["button"] + " " + controls["button--ghost"]}
          disabled={busy}
          onClick={() => {
            setText("");
            setFileName("");
            setStatus("OCR-редактор очищен.");
          }}
        >
          Очистить
        </button>
      </div>
    </div>
  );
}
