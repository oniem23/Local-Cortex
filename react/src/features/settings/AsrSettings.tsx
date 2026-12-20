import settingsCards from "./SettingsCards.module.css";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import downloadStyles from "./SettingsDownloads.module.css";
import modelLibraryStyles from "../model-library/ModelLibrary.module.css";
import libraryControls from "./LibraryControls.module.css";
import fields from "../../components/Fields.module.css";
import settingsGrid from "./SettingsGrid.module.css";
import settingsGroup from "./SettingsGroup.module.css";
import styles from "./AsrSettings.module.css";
import { Switch } from "../../components/Switch";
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
      <section
        className={[settingsGroup["settings-group"], settingsGroup["settings-group--asr"]].join(
          " ",
        )}
        data-settings-tab-panel="asr"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"ASR · распознавание"}</p>
            <h4>{"Whisper модели"}</h4>
          </div>
        </div>
        <div className={[settingsGrid["settings-grid"]].join(" ")}>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"ASR модель (Whisper)"}</span>
            <Select
              id="whisperModelSelect"
              className={[fields["field__control"]].join(" ")}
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
            <span className={[fields["field__description"]].join(" ")}>
              {"large-v3-turbo обычно лучший баланс качества и скорости для длинных созвонов."}
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Язык распознавания"}</span>
            <Select
              id="promptPresetSelect"
              className={[fields["field__control"]].join(" ")}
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
            <span className={[fields["field__description"]].join(" ")}>
              {
                "Авто определяет язык по аудио. Русский и английский задают язык распознавания без дополнительных подсказок."
              }
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Beam size"}</span>
            <input
              id="asrBeamSizeInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              max="10"
              step="1"
              value={String(values["asrBeamSizeInput"] ?? "")}
              onChange={(event) => onChange("asrBeamSizeInput", event.target.value)}
            />
            <span className={[fields["field__description"]].join(" ")}>
              {
                "Сколько вариантов декодирования проверяет Whisper. 1 быстрее, 5 обычно точнее; выше 5 медленнее."
              }
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Threads"}</span>
            <input
              id="asrThreadsInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="0"
              max="32"
              step="1"
              value={String(values["asrThreadsInput"] ?? "")}
              onChange={(event) => onChange("asrThreadsInput", event.target.value)}
            />
            <span className={[fields["field__description"]].join(" ")}>
              {
                "Потоки CPU для whisper.cpp. 4 — базовый стабильный вариант; 0 оставляет авто/настройку окружения."
              }
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Контекст анализа"}</span>
            <textarea
              id="asrAnalysisPromptInput"
              className={[fields["field__control"]].join(" ")}
              rows={4}
              placeholder="Например: я IT-специалист; повторы в речи часто означают важные задачи или уточнения; различай текущее состояние, цель, гипотезы и решения."
              value={String(values["asrAnalysisPromptInput"] ?? "")}
              onChange={(event) => onChange("asrAnalysisPromptInput", event.target.value)}
            ></textarea>
            <span className={[fields["field__description"]].join(" ")}>
              {
                "Профильный system prompt для ASR summary/structure. Не влияет на Whisper-транскрибацию."
              }
            </span>
          </label>
        </div>
        <button
          className={[controls["button"], controls["button--primary"]].join(" ")}
          id="saveAsrPreferencesButton"
          type="button"
          onClick={() => onAction("saveAsrPreferencesButton")}
        >
          Сохранить параметры ASR
        </button>
        <section className={styles.pipeline_settings_panel} id="asrPipelineSettingsPanel">
          <div
            className={[
              settingsGroup["settings-group__header"],
              settingsGroup["settings-group__header--inner"],
            ].join(" ")}
          >
            <div>
              <p className={[typography["eyebrow"]].join(" ")}>{"Pipeline"}</p>
              <h4>{"Анализ после транскрибации"}</h4>
            </div>
            <button
              className={styles.toggle}
              id="asrPipelineSettingsToggleButton"
              type="button"
              aria-expanded={Boolean(expanded["asrPipelineSettingsBody"])}
              aria-controls="asrPipelineSettingsBody"
              title="Развернуть настройки анализа"
              onClick={() => onAction("asrPipelineSettingsToggleButton")}
            >
              <span className={styles.icon} aria-hidden="true">
                {"⌄"}
              </span>
            </button>
          </div>
          <div
            className={styles.pipeline_settings_body}
            id="asrPipelineSettingsBody"
            hidden={!expanded["asrPipelineSettingsBody"]}
          >
            <div className={[settingsCards["info-card"]].join(" ")}>
              <span className={[settingsCards["info-card__label"]].join(" ")}>{"Настройки"}</span>
              <strong id="asrPipelineSettingsSummary">
                {text["asrPipelineSettingsSummary"] ?? <>{"Профиль не выбран"}</>}
              </strong>
            </div>
            <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
              <Switch
                id="asrFullAnalysisEnabledToggle"

                checked={Boolean(values["asrFullAnalysisEnabledToggle"])}
                onChange={(event) => onChange("asrFullAnalysisEnabledToggle", event.target.checked)}
              />
              <span className={[fields["field__checkbox-copy"]].join(" ")}>
                <strong>{"Разрешить полный анализ"}</strong>
                <small>
                  {
                    "Запускает все стадии pipeline и может сильно нагревать Mac. Включайте только осознанно."
                  }
                </small>
              </span>
            </label>
            <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
              <Switch
                id="asrDiagnosticsEnabledToggle"

                checked={Boolean(values["asrDiagnosticsEnabledToggle"])}
                onChange={(event) => onChange("asrDiagnosticsEnabledToggle", event.target.checked)}
              />
              <span className={[fields["field__checkbox-copy"]].join(" ")}>
                <strong>{"Вести ASR-логи"}</strong>
                <small>
                  {
                    "При включении создаётся папка diagnostics для ASR pipeline. При выключении папка удаляется."
                  }
                </small>
              </span>
            </label>
            <label className={[fields["field"]].join(" ")}>
              <span className={[fields["field__label"]].join(" ")}>{"Thinking LLM стадий"}</span>
              <Select
                id="asrPipelineThinkSelect"
                disabled={!expanded.asrPipelineSettingsReady}
                className={[fields["field__control"]].join(" ")}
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
            <div className={styles.pipeline_stage_settings} id="asrPipelineSettingsGrid">
              {slots["asrPipelineSettingsGrid"]}
            </div>
            <div className={[controls["button-row"]].join(" ")}>
              <button
                className={[controls["button"], controls["button--primary"]].join(" ")}
                id="saveAsrPipelineSettingsButton"
                disabled={!expanded.asrPipelineSettingsReady}
                type="button"
                onClick={() => onAction("saveAsrPipelineSettingsButton")}
              >
                {"Сохранить анализ"}
              </button>
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                id="resetAsrPipelineSettingsButton"
                disabled={!expanded.asrPipelineSettingsReady}
                type="button"
                onClick={() => onAction("resetAsrPipelineSettingsButton")}
              >
                {"Сбросить стадии"}
              </button>
            </div>
            <p className={[typography["inline-status"]].join(" ")} id="asrPipelineSettingsStatus">
              {text["asrPipelineSettingsStatus"] ?? <></>}
            </p>
          </div>
        </section>
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="refreshAsrModelsButton"
            type="button"
            onClick={() => onAction("refreshAsrModelsButton")}
          >
            {"Обновить модели"}
          </button>
        </div>
        <div className={[downloadStyles["download-list"]].join(" ")}>{slots.asrDownloads}</div>
        <p className={[typography["inline-status"]].join(" ")} id="asrSettingsStatus">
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
        <div className={[libraryControls["library-block"]].join(" ")}>
          <button
            className={[libraryControls["library-toggle"]].join(" ")}
            id="asrLibraryToggle"
            type="button"
            aria-expanded={Boolean(expanded["asrLibraryPanel"])}
            aria-controls="asrLibraryPanel"
            onClick={() => onAction("asrLibraryToggle")}
          >
            <span className={[libraryControls["library-toggle__copy"]].join(" ")}>
              <span className={[libraryControls["library-toggle__title"]].join(" ")}>
                {"Библиотека ASR-моделей Whisper"}
              </span>
              <span
                className={[libraryControls["library-toggle__meta"]].join(" ")}
                id="asrLibraryMeta"
              >
                {text["asrLibraryMeta"] ?? <>{"Свернуто"}</>}
              </span>
            </span>
            <span
              className={[libraryControls["library-toggle__icon"]].join(" ")}
              aria-hidden="true"
            >
              {"⌄"}
            </span>
          </button>
          <div
            className={[libraryControls["library-panel"]].join(" ")}
            id="asrLibraryPanel"
            hidden={!expanded["asrLibraryPanel"]}
          >
            <div className={modelLibraryStyles["model-library"]} id="asrModelLibrary">
              {slots["asrModelLibrary"]}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
