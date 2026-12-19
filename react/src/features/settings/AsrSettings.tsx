import { Select } from "../../components/Select";
import type { SettingsPanelProps } from "./types";

export function AsrSettings({
  values,
  options,
  expanded,
  text,
  slots,
  onChange,
  onAction,
}: SettingsPanelProps) {
  return (
    <>
      <section className="settings-group settings-group--asr" data-settings-tab-panel="asr">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"ASR · распознавание"}</p>
            <h4>{"Whisper модели"}</h4>
          </div>
        </div>
        <div className="settings-grid">
          <label className="field">
            <span className="field__label">{"ASR модель (Whisper)"}</span>
            <Select
              id="whisperModelSelect"
              className="field__control"
              value={String(values["whisperModelSelect"] ?? "")}
              onChange={(event) => onChange("whisperModelSelect", event.target.value)}
            >
              {options["whisperModelSelect"] ? (
                options["whisperModelSelect"]!.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))
              ) : (
                <></>
              )}
            </Select>
            <span className="field__description">
              {"large-v3-turbo обычно лучший баланс качества и скорости для длинных созвонов."}
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Язык распознавания"}</span>
            <Select
              id="promptPresetSelect"
              className="field__control"
              value={String(values["promptPresetSelect"] ?? "")}
              onChange={(event) => onChange("promptPresetSelect", event.target.value)}
            >
              {options["promptPresetSelect"] ? (
                options["promptPresetSelect"]!.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))
              ) : (
                <>
                  <option value="auto">{"Авто"}</option>
                  <option value="ru">{"Русский"}</option>
                  <option value="en">{"Английский"}</option>
                </>
              )}
            </Select>
            <span className="field__description">
              {
                "Авто определяет язык по аудио. Русский и английский задают язык распознавания без дополнительных подсказок."
              }
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Beam size"}</span>
            <input
              id="asrBeamSizeInput"
              className="field__control"
              type="number"
              min="1"
              max="10"
              step="1"
              value={String(values["asrBeamSizeInput"] ?? "")}
              onChange={(event) => onChange("asrBeamSizeInput", event.target.value)}
            />
            <span className="field__description">
              {
                "Сколько вариантов декодирования проверяет Whisper. 1 быстрее, 5 обычно точнее; выше 5 медленнее."
              }
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Threads"}</span>
            <input
              id="asrThreadsInput"
              className="field__control"
              type="number"
              min="0"
              max="32"
              step="1"
              value={String(values["asrThreadsInput"] ?? "")}
              onChange={(event) => onChange("asrThreadsInput", event.target.value)}
            />
            <span className="field__description">
              {
                "Потоки CPU для whisper.cpp. 4 — базовый стабильный вариант; 0 оставляет авто/настройку окружения."
              }
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Контекст анализа"}</span>
            <textarea
              id="asrAnalysisPromptInput"
              className="field__control"
              rows={4}
              placeholder="Например: я IT-специалист; повторы в речи часто означают важные задачи или уточнения; различай текущее состояние, цель, гипотезы и решения."
              value={String(values["asrAnalysisPromptInput"] ?? "")}
              onChange={(event) => onChange("asrAnalysisPromptInput", event.target.value)}
            ></textarea>
            <span className="field__description">
              {
                "Профильный system prompt для ASR summary/structure. Не влияет на Whisper-транскрибацию."
              }
            </span>
          </label>
        </div>
        <button
          className="button button--primary"
          id="saveAsrPreferencesButton"
          type="button"
          onClick={() => onAction("saveAsrPreferencesButton")}
        >
          Сохранить параметры ASR
        </button>
        <section className="pipeline-settings-panel" id="asrPipelineSettingsPanel">
          <div className="settings-group__header settings-group__header--inner">
            <div>
              <p className="eyebrow">{"Pipeline"}</p>
              <h4>{"Анализ после транскрибации"}</h4>
            </div>
            <button
              className="pipeline-settings-toggle"
              id="asrPipelineSettingsToggleButton"
              type="button"
              aria-expanded={Boolean(expanded["asrPipelineSettingsBody"])}
              aria-controls="asrPipelineSettingsBody"
              title="Развернуть настройки анализа"
              onClick={() => onAction("asrPipelineSettingsToggleButton")}
            >
              <span className="pipeline-settings-toggle__icon" aria-hidden="true">
                {"⌄"}
              </span>
            </button>
          </div>
          <div
            className="pipeline-settings-body"
            id="asrPipelineSettingsBody"
            hidden={!expanded["asrPipelineSettingsBody"]}
            style={{ display: expanded["asrPipelineSettingsBody"] ? undefined : "none" }}
          >
            <div className="info-card">
              <span className="info-card__label">{"Настройки"}</span>
              <strong id="asrPipelineSettingsSummary">
                {text["asrPipelineSettingsSummary"] ?? <>{"Профиль не выбран"}</>}
              </strong>
            </div>
            <label className="field field--checkbox">
              <input
                id="asrFullAnalysisEnabledToggle"
                type="checkbox"
                checked={Boolean(values["asrFullAnalysisEnabledToggle"])}
                onChange={(event) => onChange("asrFullAnalysisEnabledToggle", event.target.checked)}
              />
              <span className="field__checkbox-copy">
                <strong>{"Разрешить полный анализ"}</strong>
                <small>
                  {
                    "Запускает все стадии pipeline и может сильно нагревать Mac. Включайте только осознанно."
                  }
                </small>
              </span>
            </label>
            <label className="field field--checkbox">
              <input
                id="asrDiagnosticsEnabledToggle"
                type="checkbox"
                checked={Boolean(values["asrDiagnosticsEnabledToggle"])}
                onChange={(event) => onChange("asrDiagnosticsEnabledToggle", event.target.checked)}
              />
              <span className="field__checkbox-copy">
                <strong>{"Вести ASR-логи"}</strong>
                <small>
                  {
                    "При включении создаётся папка diagnostics для ASR pipeline. При выключении папка удаляется."
                  }
                </small>
              </span>
            </label>
            <label className="field">
              <span className="field__label">{"Thinking LLM стадий"}</span>
              <Select
                id="asrPipelineThinkSelect"
                disabled={!expanded.asrPipelineSettingsReady}
                className="field__control"
                value={String(values["asrPipelineThinkSelect"] ?? "")}
                onChange={(event) => onChange("asrPipelineThinkSelect", event.target.value)}
              >
                {options["asrPipelineThinkSelect"] ? (
                  options["asrPipelineThinkSelect"]!.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="off">{"Выключено"}</option>
                    <option value="on">{"Включено"}</option>
                    <option value="auto">{"Авто Ollama"}</option>
                  </>
                )}
              </Select>
            </label>
            <div className="pipeline-stage-settings" id="asrPipelineSettingsGrid">
              {slots["asrPipelineSettingsGrid"]}
            </div>
            <div className="button-row">
              <button
                className="button button--primary"
                id="saveAsrPipelineSettingsButton"
                disabled={!expanded.asrPipelineSettingsReady}
                type="button"
                onClick={() => onAction("saveAsrPipelineSettingsButton")}
              >
                {"Сохранить анализ"}
              </button>
              <button
                className="button button--ghost"
                id="resetAsrPipelineSettingsButton"
                disabled={!expanded.asrPipelineSettingsReady}
                type="button"
                onClick={() => onAction("resetAsrPipelineSettingsButton")}
              >
                {"Сбросить стадии"}
              </button>
            </div>
            <p className="inline-status" id="asrPipelineSettingsStatus">
              {text["asrPipelineSettingsStatus"] ?? <></>}
            </p>
          </div>
        </section>
        <div className="button-row">
          <button
            className="button button--ghost"
            id="refreshAsrModelsButton"
            type="button"
            onClick={() => onAction("refreshAsrModelsButton")}
          >
            {"Обновить модели"}
          </button>
        </div>
        <div className="download-list">{slots.asrDownloads}</div>
        <p className="inline-status" id="asrSettingsStatus">
          {text["asrSettingsStatus"] ?? (
            <>
              {"Кнопка "}
              <code>{"Транскрибировать"}</code>
              {" в меню "}
              <code>{"+"}</code>
              {" использует эти ASR-настройки. "}
            </>
          )}
        </p>
        <div className="library-block">
          <button
            className="library-toggle"
            id="asrLibraryToggle"
            type="button"
            aria-expanded={Boolean(expanded["asrLibraryPanel"])}
            aria-controls="asrLibraryPanel"
            onClick={() => onAction("asrLibraryToggle")}
          >
            <span className="library-toggle__copy">
              <span className="library-toggle__title">{"Библиотека ASR-моделей Whisper"}</span>
              <span className="library-toggle__meta" id="asrLibraryMeta">
                {text["asrLibraryMeta"] ?? <>{"Свернуто"}</>}
              </span>
            </span>
            <span className="library-toggle__icon" aria-hidden="true">
              {"⌄"}
            </span>
          </button>
          <div
            className="library-panel"
            id="asrLibraryPanel"
            hidden={!expanded["asrLibraryPanel"]}
            style={{ display: expanded["asrLibraryPanel"] ? undefined : "none" }}
          >
            <div className="model-library" id="asrModelLibrary">
              {slots["asrModelLibrary"]}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
