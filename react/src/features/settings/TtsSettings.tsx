import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import downloadStyles from "./SettingsDownloads.module.css";
import modelLibraryStyles from "../model-library/ModelLibrary.module.css";
import libraryControls from "./LibraryControls.module.css";
import fields from "../../components/Fields.module.css";
import settingsGroup from "./SettingsGroup.module.css";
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
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="tts"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"TTS · синтез речи"}</p>
            <h4>{"Озвучка"}</h4>
          </div>
        </div>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"TTS движок"}</span>
          <Select
            id="ttsProviderSelect"
            className={[fields["field__control"]].join(" ")}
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
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"Голос"}</span>
          <Select
            id="ttsVoiceSelect"
            disabled={!expanded.ttsVoicesReady}
            className={[fields["field__control"]].join(" ")}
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
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--primary"]].join(" ")}
            id="saveTtsPreferencesButton"
            type="button"
            disabled={!expanded.ttsVoicesReady}
            onClick={() => onAction("saveTtsPreferencesButton")}
          >
            Сохранить параметры TTS
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="refreshTtsVoicesButton"
            type="button"
            onClick={() => onAction("refreshTtsVoicesButton")}
          >
            {"Обновить голоса"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="refreshTtsLibraryButton"
            type="button"
            onClick={() => onAction("refreshTtsLibraryButton")}
          >
            {"Обновить библиотеку"}
          </button>
        </div>
        <p className={[typography["inline-status"]].join(" ")} id="ttsSettingsStatus">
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
        <div className={[downloadStyles["download-list"]].join(" ")}>{slots.ttsDownloads}</div>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"Поиск по каталогу голосов"}</span>
          <input
            id="ttsVoiceSearchInput"
            className={[fields["field__control"]].join(" ")}
            type="text"
            placeholder="Имя, язык, страна, quality..."
            value={String(values["ttsVoiceSearchInput"] ?? "")}
            onChange={(event) => onChange("ttsVoiceSearchInput", event.target.value)}
          />
        </label>
        <div className={[libraryControls["library-block"]].join(" ")}>
          <button
            className={[libraryControls["library-toggle"]].join(" ")}
            id="ttsLibraryToggle"
            type="button"
            aria-expanded={Boolean(expanded["ttsLibraryPanel"])}
            aria-controls="ttsLibraryPanel"
            onClick={() => onAction("ttsLibraryToggle")}
          >
            <span className={[libraryControls["library-toggle__copy"]].join(" ")}>
              <span className={[libraryControls["library-toggle__title"]].join(" ")}>
                {"Каталог голосов Piper"}
              </span>
              <span
                className={[libraryControls["library-toggle__meta"]].join(" ")}
                id="ttsLibraryMeta"
              >
                {text["ttsLibraryMeta"] ?? <>{"Свернуто"}</>}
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
            id="ttsLibraryPanel"
            hidden={!expanded["ttsLibraryPanel"]}
          >
            <div className={modelLibraryStyles["model-library"]} id="ttsVoiceLibrary">
              {slots["ttsVoiceLibrary"]}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
