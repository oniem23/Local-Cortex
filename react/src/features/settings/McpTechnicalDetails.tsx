import { Button } from "../../components/Button";
import settingsExtras from "./SettingsExtras.module.css";
import { useRef } from "react";
export interface McpTechnicalServer {
  name: string;
  url: string;
  checked_at?: string | null;
  protocol_version?: string | null;
  server_info?: unknown;
  error?: { code?: string; message?: string } | null;
  tools?: { name: string; description?: string; inputSchema?: unknown }[];
}
export function McpTechnicalDetails({ server }: { server: McpTechnicalServer }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        variant="ghost"
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Техническая информация · инструментов: {server.tools?.length || 0}
      </Button>
      <dialog
        ref={dialog}
        className={[settingsExtras["mcp-technical-dialog"]].join(" ")}
        aria-label={`Техническая информация MCP-сервера ${server.name}`}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <header className={[settingsExtras["mcp-technical-dialog__header"]].join(" ")}>
          <h3>Техническая информация</h3>
          <Button variant="ghost" type="button" onClick={() => dialog.current?.close()}>
            Закрыть
          </Button>
        </header>
        <p>{server.url}</p>
        {server.checked_at && <p>Последняя проверка: {server.checked_at}</p>}
        {server.protocol_version && <p>Версия протокола: {server.protocol_version}</p>}
        {server.server_info != null && <pre>{JSON.stringify(server.server_info, null, 2)}</pre>}
        {server.error && (
          <p role="alert">
            {server.error.code}: {server.error.message}
          </p>
        )}
        {server.tools?.map((tool) => (
          <section key={tool.name}>
            <h4>{tool.name}</h4>
            <p>{tool.description}</p>
            {tool.inputSchema != null && (
              <details>
                <summary>Схема аргументов</summary>
                <pre>{JSON.stringify(tool.inputSchema, null, 2)}</pre>
              </details>
            )}
          </section>
        ))}
      </dialog>
    </>
  );
}
