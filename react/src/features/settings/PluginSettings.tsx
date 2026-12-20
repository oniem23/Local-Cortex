import settingsCards from "./SettingsCards.module.css";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import settingsExtras from "./SettingsExtras.module.css";
import fields from "../../components/Fields.module.css";
import pluginStyles from "./PluginSettings.module.css";
import settingsGroup from "./SettingsGroup.module.css";
import { Switch } from "../../components/Switch";
import { useEffect, useRef, useState } from "react";
import { errorMessage, privilegedRequest, request } from "../../shared/api";
import { McpTechnicalDetails } from "./McpTechnicalDetails";
interface Plugin {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  enabled?: boolean;
  trusted?: boolean;
  error?: string;
  capabilities?: string[];
  type?: string;
  version?: string;
  effective_enabled?: boolean;
  permissions?: string[];
  dangerous_permissions?: string[];
  security_warnings?: string[];
  handler_status?: { security_warnings?: string[] };
  security_note?: string;
  docs_status?: { path: string; available: boolean; url?: string }[];
  errors?: string[];
  plugin_dir?: string;
  manifest_path?: string;
}
interface McpServer {
  id: string;
  name: string;
  url: string;
  status: string;
  enabled_profile_ids?: number[];
  write_enabled_profile_ids?: number[];
  tools?: { name: string; description?: string }[];
  last_error?: string;
  error?: { code?: string; message?: string } | null;
  checked_at?: string | null;
  protocol_version?: string | null;
  server_info?: unknown;
}
interface McpAction {
  id: string;
  operation: string;
  preview?: string;
  status: string;
  expires_at?: string;
  profile_id: number;
  session_id: string;
  result?: unknown;
}
interface PluginSettingsProps {
  profileId: number | null;
  sessionId: string | null;
}
export function PluginSettings({ profileId, sessionId }: PluginSettingsProps) {
  const [trustedIds, setTrustedIds] = useState<string[]>([]);
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [invalid, setInvalid] = useState<Plugin[]>([]);
  const [servers, setServers] = useState<McpServer[]>([]);
  const [actions, setActions] = useState<McpAction[]>([]);
  const [selectedAction, setSelectedAction] = useState<McpAction | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const scope = `${profileId}:${sessionId}`;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const actionsRevision = useRef(0);
  const operationRevision = useRef(0);
  useEffect(() => {
    operationRevision.current += 1;
    setActions([]);
    setSelectedAction(null);
    setBusy(false);
    setStatus("");
    return () => {
      actionsRevision.current += 1;
      operationRevision.current += 1;
    };
  }, [scope]);
  const loadPlugins = async () => {
    const data = await request<{
      plugins?: Plugin[];
      invalid_plugins?: Plugin[];
      trusted_plugin_ids?: string[];
    }>("/plugins");
    setPlugins(data.plugins || []);
    setInvalid(data.invalid_plugins || []);
    setTrustedIds(data.trusted_plugin_ids || []);
  };
  useEffect(() => {
    let active = true;
    void request<{ plugins?: Plugin[]; invalid_plugins?: Plugin[]; trusted_plugin_ids?: string[] }>(
      "/plugins",
    )
      .then((data) => {
        if (active) {
          setPlugins(data.plugins || []);
          setInvalid(data.invalid_plugins || []);
          setTrustedIds(data.trusted_plugin_ids || []);
        }
      })
      .catch((error: unknown) => {
        if (active) setStatus(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, []);
  const run = async (operation: () => Promise<void>) => {
    if (busy) return;
    const revision = ++operationRevision.current;
    const current = () => scopeRef.current === scope && operationRevision.current === revision;
    setBusy(true);
    setStatus("Выполняется…");
    try {
      await operation();
      if (current()) setStatus("Готово.");
    } catch (error) {
      if (current()) setStatus(errorMessage(error));
    } finally {
      if (current()) setBusy(false);
    }
  };
  const loadActions = async () => {
    const revision = ++actionsRevision.current;
    if (!profileId || !sessionId) {
      setActions([]);
      return;
    }
    const query = new URLSearchParams({ profile_id: String(profileId), session_id: sessionId });
    const result = await privilegedRequest<{ actions?: McpAction[] }>(`/mcp/actions?${query}`);
    if (scopeRef.current !== scope || actionsRevision.current !== revision) return;
    setActions(result.actions || []);
  };
  const loadServers = async () => {
    const data = await privilegedRequest<{ servers?: McpServer[] }>("/mcp/servers");
    setServers(data.servers || []);
    if (scopeRef.current === scope) await loadActions();
  };
  return (
    <section className={[settingsGroup["settings-group"]].join(" ")}>
      <div className={[settingsGroup["settings-group__header"]].join(" ")}>
        <div>
          <p className={[typography["eyebrow"]].join(" ")}>Расширения</p>
          <h4>Plugins</h4>
        </div>
        <button
          className={[controls["button"], controls["button--ghost"]].join(" ")}
          disabled={busy}
          onClick={() => void run(loadPlugins)}
        >
          Обновить
        </button>
      </div>
      <div className={[pluginStyles["plugins-summary"]].join(" ")}>
        <span>
          Installed: <strong>{plugins.length}</strong>
        </span>
        <span>
          Enabled: <strong>{plugins.filter((item) => item.effective_enabled).length}</strong>
        </span>
        <span>
          Trusted ids: <strong>{trustedIds.join(", ") || "none"}</strong>
        </span>
      </div>
      <div className={[pluginStyles["plugins-list"]].join(" ")}>
        {plugins.map((plugin) => (
          <article className={[pluginStyles["plugin-card"]].join(" ")} key={plugin.id}>
            <div className={[pluginStyles["plugin-card__title-row"]].join(" ")}>
              <div>
                <strong>{plugin.name || plugin.title || plugin.id}</strong>
                <span>
                  {plugin.id} · {plugin.type || "unknown"} · v{plugin.version || "0"}
                </span>
              </div>
              <span
                className={[
                  pluginStyles["plugin-status"],
                  pluginStyles[
                    `plugin-status--${!plugin.trusted ? "untrusted" : plugin.enabled && plugin.effective_enabled ? "enabled" : "disabled"}`
                  ],
                ].join(" ")}
              >
                {!plugin.trusted
                  ? "Detected, not trusted"
                  : plugin.enabled && plugin.effective_enabled
                    ? "Enabled"
                    : "Disabled"}
              </span>
            </div>
            <p>{plugin.description}</p>
            <div className={[pluginStyles["plugin-meta-row"]].join(" ")}>
              <span className={[pluginStyles["plugin-meta-row__label"]].join(" ")}>
                Permissions
              </span>
              <span>
                {plugin.permissions?.length ? (
                  plugin.permissions.map((permission) => (
                    <span className={[pluginStyles["plugin-pill"]].join(" ")} key={permission}>
                      {permission}
                    </span>
                  ))
                ) : (
                  <span
                    className={[
                      pluginStyles["plugin-pill"],
                      pluginStyles["plugin-pill--muted"],
                    ].join(" ")}
                  >
                    none
                  </span>
                )}
              </span>
            </div>
            {!!plugin.dangerous_permissions?.length && (
              <div className={[pluginStyles["plugin-warning"]].join(" ")}>
                Dangerous permissions:{" "}
                {plugin.dangerous_permissions.map((permission) => (
                  <span
                    className={[
                      pluginStyles["plugin-pill"],
                      pluginStyles["plugin-pill--danger"],
                    ].join(" ")}
                    key={permission}
                  >
                    {permission}
                  </span>
                ))}
              </div>
            )}
            {!!(plugin.security_warnings || plugin.handler_status?.security_warnings)?.length && (
              <div className={[pluginStyles["plugin-warning"]].join(" ")}>
                Security warnings:{" "}
                {(plugin.security_warnings || plugin.handler_status?.security_warnings)!.map(
                  (warning) => (
                    <span
                      className={[
                        pluginStyles["plugin-pill"],
                        pluginStyles["plugin-pill--danger"],
                      ].join(" ")}
                      key={warning}
                    >
                      {warning}
                    </span>
                  ),
                )}
              </div>
            )}
            <div className={[pluginStyles["plugin-meta-row"]].join(" ")}>
              <span className={[pluginStyles["plugin-meta-row__label"]].join(" ")}>Docs</span>
              <span>
                {plugin.docs_status?.length ? (
                  plugin.docs_status.map((doc) =>
                    doc.available ? (
                      <a
                        className={[
                          pluginStyles["plugin-pill"],
                          pluginStyles["plugin-doc-link"],
                        ].join(" ")}
                        target="_blank"
                        rel="noopener noreferrer"
                        key={doc.path}
                        href={
                          doc.url ||
                          `/plugins/${encodeURIComponent(plugin.id)}/docs/${doc.path.split("/").map(encodeURIComponent).join("/")}`
                        }
                      >
                        {doc.path}
                      </a>
                    ) : (
                      <span
                        className={[
                          pluginStyles["plugin-pill"],
                          pluginStyles["plugin-pill--muted"],
                        ].join(" ")}
                        key={doc.path}
                      >
                        {doc.path} (missing)
                      </span>
                    ),
                  )
                ) : (
                  <span
                    className={[
                      pluginStyles["plugin-pill"],
                      pluginStyles["plugin-pill--muted"],
                    ].join(" ")}
                  >
                    no docs
                  </span>
                )}
              </span>
            </div>
            <p className={[pluginStyles["plugin-note"]].join(" ")}>
              {plugin.security_note ||
                (plugin.trusted
                  ? "Trusted backend handler available."
                  : "Detected, but not trusted. Execution unavailable.")}
            </p>
            <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
              <Switch
                checked={Boolean(plugin.trusted && plugin.enabled)}
                disabled={busy || !plugin.trusted}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  void run(async () => {
                    await request(`/plugins/${encodeURIComponent(plugin.id)}/enabled`, {
                      method: "POST",
                      body: { enabled },
                    });
                    await loadPlugins();
                  });
                }}
              />
              <span>Включён</span>
            </label>
          </article>
        ))}
        {invalid.map((plugin, index) => (
          <article className={[pluginStyles["plugin-card"]].join(" ")} key={plugin.id || index}>
            <h5>{plugin.plugin_dir || plugin.name || plugin.id}</h5>
            <p>{plugin.manifest_path}</p>
            <p role="alert">{plugin.errors?.join("; ") || plugin.error || "Некорректный plugin"}</p>
          </article>
        ))}
        {!plugins.length && !invalid.length && (
          <p className={[typography["subtle"]].join(" ")}>Plugins не установлены.</p>
        )}
      </div>
      <div className={[settingsGroup["settings-group__header"]].join(" ")}>
        <h4>MCP-серверы</h4>
        <button
          className={[controls["button"], controls["button--ghost"]].join(" ")}
          disabled={busy}
          onClick={() => void run(loadServers)}
        >
          Загрузить MCP-серверы
        </button>
      </div>
      <form
        className={[settingsExtras["mcp-server-form"]].join(" ")}
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await privilegedRequest(
              editing ? `/mcp/servers/${encodeURIComponent(editing)}` : "/mcp/servers",
              { method: editing ? "PATCH" : "POST", body: { name: name.trim(), url: url.trim() } },
            );
            setEditing(null);
            setName("");
            setUrl("");
            await loadServers();
          });
        }}
      >
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>Название</span>
          <input
            className={[fields["field__control"]].join(" ")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
          />
        </label>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>URL</span>
          <input
            type="url"
            className={[fields["field__control"]].join(" ")}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            required
          />
        </label>
        <div className={[controls["button-row"]].join(" ")}>
          <button className={[controls["button"]].join(" ")} disabled={busy}>
            {editing ? "Сохранить" : "Добавить MCP"}
          </button>
          {editing && (
            <button
              className={[controls["button"], controls["button--ghost"]].join(" ")}
              type="button"
              onClick={() => {
                setEditing(null);
                setName("");
                setUrl("");
              }}
            >
              Отмена
            </button>
          )}
        </div>
      </form>
      <div className={[pluginStyles["plugins-list"]].join(" ")}>
        {servers.map((server) => (
          <article className={[pluginStyles["plugin-card"]].join(" ")} key={server.id}>
            <h5>{server.name}</h5>
            <McpTechnicalDetails server={server} />
            <p>Статус: {server.status}</p>
            {(server.last_error || server.error) && (
              <p role="alert">{server.last_error || server.error?.message || server.error?.code}</p>
            )}
            <div className={[controls["button-row"]].join(" ")}>
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                disabled={busy}
                onClick={() => {
                  setEditing(server.id);
                  setName(server.name);
                  setUrl(server.url);
                }}
              >
                Изменить
              </button>
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await privilegedRequest(`/mcp/servers/${encodeURIComponent(server.id)}/check`, {
                      method: "POST",
                      body: {},
                    });
                    await loadServers();
                  })
                }
              >
                Проверить
              </button>
              <button
                className={[controls["button"], controls["button--danger"]].join(" ")}
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Удалить MCP-сервер «${server.name}»?`))
                    void run(async () => {
                      await privilegedRequest(`/mcp/servers/${encodeURIComponent(server.id)}`, {
                        method: "DELETE",
                      });
                      await loadServers();
                    });
                }}
              >
                Удалить
              </button>
            </div>
            <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
              <Switch
                checked={Boolean(profileId && server.enabled_profile_ids?.includes(profileId))}
                disabled={busy || !profileId || server.status !== "connected"}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  void run(async () => {
                    await privilegedRequest(
                      `/mcp/servers/${encodeURIComponent(server.id)}/profiles/${profileId}`,
                      { method: "POST", body: { enabled } },
                    );
                    await loadServers();
                  });
                }}
              />
              <span>Разрешить инструменты для текущего профиля</span>
            </label>
            <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
              <Switch
                checked={Boolean(
                  profileId && server.write_enabled_profile_ids?.includes(profileId),
                )}
                disabled={
                  busy ||
                  !profileId ||
                  !server.enabled_profile_ids?.includes(profileId) ||
                  server.status !== "connected"
                }
                onChange={(event) => {
                  const enabled = event.target.checked;
                  if (
                    enabled &&
                    !window.confirm(
                      "Разрешить предложения записи для этого профиля? Каждое действие требует подтверждения.",
                    )
                  )
                    return;
                  void run(async () => {
                    await privilegedRequest(
                      `/mcp/servers/${encodeURIComponent(server.id)}/write-profiles/${profileId}`,
                      { method: "POST", body: { enabled } },
                    );
                    await loadServers();
                  });
                }}
              />
              <span>Разрешить предложения записи</span>
            </label>
            {server.tools?.map((tool) => (
              <p className={[typography["subtle"]].join(" ")} key={tool.name}>
                {tool.name}: {tool.description}
              </p>
            ))}
          </article>
        ))}
      </div>
      <h5>Ожидающие подтверждения</h5>
      <button
        className={[controls["button"], controls["button--ghost"]].join(" ")}
        disabled={busy || !profileId || !sessionId}
        onClick={() => void run(loadActions)}
      >
        Обновить действия
      </button>
      {actions
        .filter((action) => action.profile_id === profileId && action.session_id === sessionId)
        .map((action) => (
          <article className={[pluginStyles["plugin-card"]].join(" ")} key={action.id}>
            <strong>{action.operation}</strong>
            <p>
              {action.status} · {action.expires_at}
            </p>
            <button
              className={[controls["button"], controls["button--ghost"]].join(" ")}
              onClick={() => setSelectedAction(action)}
            >
              Просмотреть
            </button>
          </article>
        ))}
      {selectedAction &&
        selectedAction.profile_id === profileId &&
        selectedAction.session_id === sessionId && (
          <div className={[settingsCards["info-card"]].join(" ")}>
            <h5>{selectedAction.operation}</h5>
            <pre>{selectedAction.preview || "Предпросмотр недоступен."}</pre>
            {selectedAction.result != null && (
              <pre>
                {typeof selectedAction.result === "string"
                  ? selectedAction.result
                  : JSON.stringify(selectedAction.result, null, 2)}
              </pre>
            )}
            <div className={[controls["button-row"]].join(" ")}>
              {selectedAction.status === "pending" &&
                ["confirm", "cancel"].map((decision) => (
                  <button
                    className={[
                      controls["button"],
                      controls[decision === "confirm" ? "button--primary" : "button--danger"],
                    ].join(" ")}
                    key={decision}
                    disabled={
                      busy ||
                      selectedAction.profile_id !== profileId ||
                      selectedAction.session_id !== sessionId ||
                      Boolean(
                        selectedAction.expires_at &&
                        Date.parse(selectedAction.expires_at) <= Date.now(),
                      )
                    }
                    onClick={() =>
                      void run(async () => {
                        if (
                          scopeRef.current !== scope ||
                          selectedAction.profile_id !== profileId ||
                          selectedAction.session_id !== sessionId
                        )
                          return;
                        await privilegedRequest(
                          `/mcp/actions/${encodeURIComponent(selectedAction.id)}/${decision}`,
                          {
                            method: "POST",
                            body: { profile_id: profileId, session_id: sessionId },
                          },
                          { retry: false },
                        );
                        if (scopeRef.current !== scope) return;
                        setSelectedAction(null);
                        await loadActions();
                      })
                    }
                  >
                    {decision === "confirm" ? "Подтвердить действие" : "Отменить действие"}
                  </button>
                ))}
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                onClick={() => setSelectedAction(null)}
              >
                Закрыть
              </button>
            </div>
          </div>
        )}
      <p className={[typography["inline-status"]].join(" ")} role="status">
        {status}
      </p>
    </section>
  );
}
