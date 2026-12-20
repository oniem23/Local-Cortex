import modelLibraryStyles from "../model-library/ModelLibrary.module.css";
import settingsCards from "./SettingsCards.module.css";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import downloadStyles from "./SettingsDownloads.module.css";
import fields from "../../components/Fields.module.css";
import settingsGrid from "./SettingsGrid.module.css";
import settingsGroup from "./SettingsGroup.module.css";
import { Switch } from "../../components/Switch";
import { Select } from "../../components/Select";
import type { SettingsPanelProps } from "./types";

export function VisionSettings({
  values,
  options,
  text,
  slots,
  onChange,
  onAction,
}: SettingsPanelProps) {
  return (
    <>
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="vision"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"Vision · изображения"}</p>
            <h4>{"Vision-модели и изображения в чате"}</h4>
          </div>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="refreshVisionButton"
            type="button"
            onClick={() => onAction("refreshVisionButton")}
          >
            {"Обновить"}
          </button>
        </div>
        <div className={[settingsCards["info-card"]].join(" ")}>
          <span className={[settingsCards["info-card__label"]].join(" ")}>
            {"Готовность runtime"}
          </span>
          <strong id="visionRuntimeSummary">
            {text["visionRuntimeSummary"] ?? <>{"Проверяю локальные vision-модели…"}</>}
          </strong>
        </div>
        <div className={modelLibraryStyles["model-library"]} id="visionModelLibrary">
          {slots["visionModelLibrary"]}
        </div>
        <div className={[downloadStyles["download-list"]].join(" ")}>{slots.visionDownloads}</div>
        <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
          <Switch
            id="chatImagesEnabledToggle"

            checked={Boolean(values["chatImagesEnabledToggle"])}
            onChange={(event) => onChange("chatImagesEnabledToggle", event.target.checked)}
          />
          <span className={[fields["field__checkbox-copy"]].join(" ")}>
            <span>{"Изображения в обычном чате"}</span>
            <small>{"Разрешить picker, paste и drag-and-drop PNG/JPEG/WebP."}</small>
          </span>
        </label>
        <div className={[settingsGrid["settings-grid"]].join(" ")}>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Основная vision-модель"}</span>
            <Select
              id="visionModelSelect"
              className={[fields["field__control"]].join(" ")}
              value={String(values["visionModelSelect"] ?? "")}
              onChange={(event) => onChange("visionModelSelect", event.target.value)}
            >
              {options["visionModelSelect"] ? (
                options["visionModelSelect"]!.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))
              ) : (
                <>
                  <option value="auto">{"Auto — первая установленная"}</option>
                  <option value="qwen2.5vl:3b">{"Qwen2.5-VL 3B"}</option>
                  <option value="qwen2.5vl:7b">{"Qwen2.5-VL 7B"}</option>
                  <option value="gemma3:4b">{"Gemma 3 4B"}</option>
                </>
              )}
            </Select>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Text-model fallback"}</span>
            <Select
              id="visionFallbackSelect"
              className={[fields["field__control"]].join(" ")}
              value={String(values["visionFallbackSelect"] ?? "")}
              onChange={(event) => onChange("visionFallbackSelect", event.target.value)}
            >
              {options["visionFallbackSelect"] ? (
                options["visionFallbackSelect"]!.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))
              ) : (
                <>
                  <option value="vision_context">{"Vision context → выбранная LLM"}</option>
                  <option value="error">{"Только явная ошибка"}</option>
                </>
              )}
            </Select>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Vision context, токены"}</span>
            <input
              id="visionNumCtxInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="4096"
              max="131072"
              step="1024"
              value={String(values["visionNumCtxInput"] ?? "")}
              onChange={(event) => onChange("visionNumCtxInput", event.target.value)}
            />
            <small>
              {
                "Рекомендуется 8192. Больший context уменьшает риск ошибки, но требует больше памяти."
              }
            </small>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Vision output tokens"}</span>
            <input
              id="visionOutputTokensInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="128"
              max="8192"
              step="128"
              value={String(values["visionOutputTokensInput"] ?? "")}
              onChange={(event) => onChange("visionOutputTokensInput", event.target.value)}
            />
            <small>
              {
                "По умолчанию и рекомендуется — 1024. Ниже ставить не рекомендуется: текст или таблица могут обрезаться. Для больших таблиц может понадобиться больше; обычные текстовые ответы это не меняет."
              }
            </small>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"OCR assist"}</span>
            <Select
              id="visionOcrAssistSelect"
              className={[fields["field__control"]].join(" ")}
              value={String(values["visionOcrAssistSelect"] ?? "")}
              onChange={(event) => onChange("visionOcrAssistSelect", event.target.value)}
            >
              {options["visionOcrAssistSelect"] ? (
                options["visionOcrAssistSelect"]!.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))
              ) : (
                <>
                  <option value="auto">{"Auto — optional evidence"}</option>
                  <option value="on">{"On — OCR обязателен"}</option>
                  <option value="off">{"Off"}</option>
                  <option value="ocr_only">{"OCR only — degraded mode"}</option>
                </>
              )}
            </Select>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Языки OCR"}</span>
            <input
              id="visionOcrLanguageInput"
              className={[fields["field__control"]].join(" ")}
              type="text"
              placeholder="Пусто = eng+deu+fra+spa+rus+ukr"
              value={String(values["visionOcrLanguageInput"] ?? "")}
              onChange={(event) => onChange("visionOcrLanguageInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Изображений в сообщении"}</span>
            <input
              id="visionMaxImagesInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              max="10"
              step="1"
              value={String(values["visionMaxImagesInput"] ?? "")}
              onChange={(event) => onChange("visionMaxImagesInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Один файл, MB"}</span>
            <input
              id="visionMaxFileMbInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              max="100"
              step="1"
              value={String(values["visionMaxFileMbInput"] ?? "")}
              onChange={(event) => onChange("visionMaxFileMbInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Все файлы, MB"}</span>
            <input
              id="visionMaxTotalMbInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              max="400"
              step="1"
              value={String(values["visionMaxTotalMbInput"] ?? "")}
              onChange={(event) => onChange("visionMaxTotalMbInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Максимум мегапикселей"}</span>
            <input
              id="visionMaxMegapixelsInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              max="100"
              step="1"
              value={String(values["visionMaxMegapixelsInput"] ?? "")}
              onChange={(event) => onChange("visionMaxMegapixelsInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Максимальная сторона, px"}</span>
            <input
              id="visionMaxSideInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="256"
              max="16384"
              step="64"
              value={String(values["visionMaxSideInput"] ?? "")}
              onChange={(event) => onChange("visionMaxSideInput", event.target.value)}
            />
          </label>
        </div>
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--primary"]].join(" ")}
            id="saveVisionSettingsButton"
            type="button"
            onClick={() => onAction("saveVisionSettingsButton")}
          >
            {"Сохранить Vision"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="resetVisionSettingsButton"
            type="button"
            onClick={() => onAction("resetVisionSettingsButton")}
          >
            {"Сбросить"}
          </button>
        </div>
        <p className={[typography["inline-status"]].join(" ")} id="visionSettingsStatus">
          {text["visionSettingsStatus"] ?? <></>}
        </p>
        <div className={[settingsCards["info-card"]].join(" ")}>
          <span className={[settingsCards["info-card__label"]].join(" ")}>
            {"Кэш изображений профиля"}
          </span>
          <strong id="visionCacheSummary">
            {text["visionCacheSummary"] ?? <>{"Нет данных"}</>}
          </strong>
        </div>
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="refreshVisionCacheButton"
            type="button"
            onClick={() => onAction("refreshVisionCacheButton")}
          >
            {"Обновить кэш"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="cleanupVisionOrphansButton"
            type="button"
            onClick={() => onAction("cleanupVisionOrphansButton")}
          >
            {"Удалить orphan-файлы"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="cleanupVisionCacheButton"
            type="button"
            onClick={() => onAction("cleanupVisionCacheButton")}
          >
            {"Очистить кэш профиля"}
          </button>
        </div>
        <p className={[typography["subtle"]].join(" ")}>
          {"Активные задачи пропускаются при очистке. История сообщений не получает binary/base64."}
        </p>
      </section>
    </>
  );
}
