import { Select } from "../../components/Select";
import type { ReactNode } from "react";
import type { ModelEntry, Theme } from "../../shared/types";

interface ChatHeaderProps {
  title: string;
  thinkingControl?: ReactNode;
  models: ModelEntry[];
  selectedModel: string;
  busy: boolean;
  contextText?: string;
  onModelChange: (model: string) => void;
  onRagOpen: () => void;
  onClearContext: () => void;
  connectionStatus: string;
  sidebarOpen: boolean;
  theme: Theme;
  onSidebarToggle: () => void;
  onThemeToggle: () => void;
  onSettingsOpen?: () => void;
}

export function ChatHeader({
  title,
  thinkingControl,
  models,
  selectedModel,
  busy,
  contextText,
  onModelChange,
  onRagOpen,
  onClearContext,
  connectionStatus,
  sidebarOpen,
  theme,
  onSidebarToggle,
  onThemeToggle,
  onSettingsOpen,
}: ChatHeaderProps) {
  return (
    <header className="topbar react-topbar">
      <div className="topbar__main">
        <button
          className="icon-button"
          id="toggleSidebarButton"
          type="button"
          aria-label="Открыть список диалогов"
          aria-controls="sidebar"
          aria-expanded={sidebarOpen}
          onClick={onSidebarToggle}
        >
          <span />
          <span />
          <span />
        </button>
        <div className="topbar__titles">
          <div className="topbar__row">
            <h2>{title}</h2>
            <span className="status-pill">{connectionStatus}</span>
            {thinkingControl}
            <label className="quick-model-switch react-model-switch">
              <span className="quick-model-switch__label">Модель</span>
              <Select
                aria-label="Модель чата"
                className="field__control react-model-select"
                value={selectedModel}
                disabled={busy}
                onChange={(event) => onModelChange(event.target.value)}
              >
                <option value="" disabled>
                  Выберите модель
                </option>
                <option value="__auto_router__">Auto / Smart Router</option>
                <option value="__local_calculator__">Local Calculator</option>
                {models.map((model) => (
                  <option key={model.name} value={model.name}>
                    {model.title || model.name}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          {contextText && (
            <div className="topbar__meta">
              <p className="subtle">{contextText}</p>
              <button className="context-clear-button" type="button" onClick={onClearContext}>
                Удалить context
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="topbar__actions">
        <button
          className="button button--ghost topbar-icon-button"
          type="button"
          aria-label="Открыть RAG"
          onClick={onRagOpen}
        >
          RAG
        </button>
        <button
          className={`button button--ghost theme-toggle-button theme-toggle-button--${theme}`}
          type="button"
          aria-pressed={theme === "light"}
          aria-label={theme === "light" ? "Включить тёмную тему" : "Включить светлую тему"}
          title="Переключить тему"
          onClick={onThemeToggle}
        >
          <svg
            className="theme-toggle-button__icon theme-toggle-button__icon--sun"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.75v2.1M12 19.15v2.1M4.85 4.85l1.48 1.48M17.67 17.67l1.48 1.48M2.75 12h2.1M19.15 12h2.1M4.85 19.15l1.48-1.48M17.67 6.33l1.48-1.48" />
          </svg>
          <svg
            className="theme-toggle-button__icon theme-toggle-button__icon--moon"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M20.25 14.5A7.8 7.8 0 0 1 9.5 3.75 8.25 8.25 0 1 0 20.25 14.5Z" />
          </svg>
        </button>
        <button
          className="button button--ghost topbar-icon-button settings-icon-button"
          type="button"
          aria-label="Открыть настройки"
          title="Открыть настройки"
          disabled={!onSettingsOpen}
          onClick={onSettingsOpen}
        >
          <svg className="topbar-icon-button__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5.5h14M5 12h14M5 18.5h14" />
            <circle className="settings-slider-knob" cx="15" cy="5.5" r="2.25" />
            <circle className="settings-slider-knob" cx="10.5" cy="12" r="2.25" />
            <circle className="settings-slider-knob" cx="8.5" cy="18.5" r="2.25" />
          </svg>
        </button>
      </div>
    </header>
  );
}
