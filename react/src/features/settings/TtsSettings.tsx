import { Select } from "../../components/Select";
import type { SettingsPanelProps } from "./types";

export function TtsSettings({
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
      <section className="settings-group" data-settings-tab-panel="tts">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"TTS · синтез речи"}</p>
            <h4>{"Озвучка"}</h4>
          </div>
        </div>
        <label className="field">
          <span className="field__label">{"TTS движок"}</span>
          <Select
            id="ttsProviderSelect"
            className="field__control"
            value={String(values["ttsProviderSelect"] ?? "")}
            onChange={(event) => onChange("ttsProviderSelect", event.target.value)}
          >
            {options["ttsProviderSelect"] ? (
              options["ttsProviderSelect"]!.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            ) : (
              <>
                <option value="piper">{"Piper (local)"}</option>
              </>
            )}
          </Select>
        </label>
        <label className="field">
          <span className="field__label">{"Голос"}</span>
          <Select
            id="ttsVoiceSelect"
            disabled={!expanded.ttsVoicesReady}
            className="field__control"
            value={String(values["ttsVoiceSelect"] ?? "")}
            onChange={(event) => onChange("ttsVoiceSelect", event.target.value)}
          >
            {options["ttsVoiceSelect"] ? (
              options["ttsVoiceSelect"]!.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))
            ) : (
              <></>
            )}
          </Select>
        </label>
        <div className="button-row">
          <button
            className="button button--primary"
            id="saveTtsPreferencesButton"
            type="button"
            disabled={!expanded.ttsVoicesReady}
            onClick={() => onAction("saveTtsPreferencesButton")}
          >
            Сохранить параметры TTS
          </button>
          <button
            className="button button--ghost"
            id="refreshTtsVoicesButton"
            type="button"
            onClick={() => onAction("refreshTtsVoicesButton")}
          >
            {"Обновить голоса"}
          </button>
          <button
            className="button button--ghost"
            id="refreshTtsLibraryButton"
            type="button"
            onClick={() => onAction("refreshTtsLibraryButton")}
          >
            {"Обновить библиотеку"}
          </button>
        </div>
        <p className="inline-status" id="ttsSettingsStatus">
          {text["ttsSettingsStatus"] ?? (
            <>
              {"Кнопка "}
              <code>{"Озвучить"}</code>
              {" в меню "}
              <code>{"+"}</code>
              {" использует выбранный локальный голос."}
            </>
          )}
        </p>
        <div className="download-list">{slots.ttsDownloads}</div>
        <label className="field">
          <span className="field__label">{"Поиск по каталогу голосов"}</span>
          <input
            id="ttsVoiceSearchInput"
            className="field__control"
            type="text"
            placeholder="Имя, язык, страна, quality..."
            value={String(values["ttsVoiceSearchInput"] ?? "")}
            onChange={(event) => onChange("ttsVoiceSearchInput", event.target.value)}
          />
        </label>
        <div className="library-block">
          <button
            className="library-toggle"
            id="ttsLibraryToggle"
            type="button"
            aria-expanded={Boolean(expanded["ttsLibraryPanel"])}
            aria-controls="ttsLibraryPanel"
            onClick={() => onAction("ttsLibraryToggle")}
          >
            <span className="library-toggle__copy">
              <span className="library-toggle__title">{"Каталог голосов Piper"}</span>
              <span className="library-toggle__meta" id="ttsLibraryMeta">
                {text["ttsLibraryMeta"] ?? <>{"Свернуто"}</>}
              </span>
            </span>
            <span className="library-toggle__icon" aria-hidden="true">
              {"⌄"}
            </span>
          </button>
          <div
            className="library-panel"
            id="ttsLibraryPanel"
            hidden={!expanded["ttsLibraryPanel"]}
            style={{ display: expanded["ttsLibraryPanel"] ? undefined : "none" }}
          >
            <div className="model-library" id="ttsVoiceLibrary">
              {slots["ttsVoiceLibrary"]}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
