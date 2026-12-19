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
      <section className="settings-group settings-group--vision" data-settings-tab-panel="vision">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"Vision · изображения"}</p>
            <h4>{"Vision-модели и изображения в чате"}</h4>
          </div>
          <button
            className="button button--ghost"
            id="refreshVisionButton"
            type="button"
            onClick={() => onAction("refreshVisionButton")}
          >
            {"Обновить"}
          </button>
        </div>
        <div className="info-card">
          <span className="info-card__label">{"Готовность runtime"}</span>
          <strong id="visionRuntimeSummary">
            {text["visionRuntimeSummary"] ?? <>{"Проверяю локальные vision-модели…"}</>}
          </strong>
        </div>
        <div className="model-library model-library--vision" id="visionModelLibrary">
          {slots["visionModelLibrary"]}
        </div>
        <div className="download-list">{slots.visionDownloads}</div>
        <label className="field field--checkbox">
          <input
            id="chatImagesEnabledToggle"
            type="checkbox"
            checked={Boolean(values["chatImagesEnabledToggle"])}
            onChange={(event) => onChange("chatImagesEnabledToggle", event.target.checked)}
          />
          <span className="field__checkbox-copy">
            <span>{"Изображения в обычном чате"}</span>
            <small>{"Разрешить picker, paste и drag-and-drop PNG/JPEG/WebP."}</small>
          </span>
        </label>
        <div className="settings-grid">
          <label className="field">
            <span className="field__label">{"Основная vision-модель"}</span>
            <Select
              id="visionModelSelect"
              className="field__control"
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
          <label className="field">
            <span className="field__label">{"Text-model fallback"}</span>
            <Select
              id="visionFallbackSelect"
              className="field__control"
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
          <label className="field">
            <span className="field__label">{"Vision context, токены"}</span>
            <input
              id="visionNumCtxInput"
              className="field__control"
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
          <label className="field">
            <span className="field__label">{"Vision output tokens"}</span>
            <input
              id="visionOutputTokensInput"
              className="field__control"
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
          <label className="field">
            <span className="field__label">{"OCR assist"}</span>
            <Select
              id="visionOcrAssistSelect"
              className="field__control"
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
          <label className="field">
            <span className="field__label">{"Языки OCR"}</span>
            <input
              id="visionOcrLanguageInput"
              className="field__control"
              type="text"
              placeholder="Пусто = eng+deu+fra+spa+rus+ukr"
              value={String(values["visionOcrLanguageInput"] ?? "")}
              onChange={(event) => onChange("visionOcrLanguageInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"Изображений в сообщении"}</span>
            <input
              id="visionMaxImagesInput"
              className="field__control"
              type="number"
              min="1"
              max="10"
              step="1"
              value={String(values["visionMaxImagesInput"] ?? "")}
              onChange={(event) => onChange("visionMaxImagesInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"Один файл, MB"}</span>
            <input
              id="visionMaxFileMbInput"
              className="field__control"
              type="number"
              min="1"
              max="100"
              step="1"
              value={String(values["visionMaxFileMbInput"] ?? "")}
              onChange={(event) => onChange("visionMaxFileMbInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"Все файлы, MB"}</span>
            <input
              id="visionMaxTotalMbInput"
              className="field__control"
              type="number"
              min="1"
              max="400"
              step="1"
              value={String(values["visionMaxTotalMbInput"] ?? "")}
              onChange={(event) => onChange("visionMaxTotalMbInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"Максимум мегапикселей"}</span>
            <input
              id="visionMaxMegapixelsInput"
              className="field__control"
              type="number"
              min="1"
              max="100"
              step="1"
              value={String(values["visionMaxMegapixelsInput"] ?? "")}
              onChange={(event) => onChange("visionMaxMegapixelsInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"Максимальная сторона, px"}</span>
            <input
              id="visionMaxSideInput"
              className="field__control"
              type="number"
              min="256"
              max="16384"
              step="64"
              value={String(values["visionMaxSideInput"] ?? "")}
              onChange={(event) => onChange("visionMaxSideInput", event.target.value)}
            />
          </label>
        </div>
        <div className="button-row">
          <button
            className="button button--primary"
            id="saveVisionSettingsButton"
            type="button"
            onClick={() => onAction("saveVisionSettingsButton")}
          >
            {"Сохранить Vision"}
          </button>
          <button
            className="button button--ghost"
            id="resetVisionSettingsButton"
            type="button"
            onClick={() => onAction("resetVisionSettingsButton")}
          >
            {"Сбросить"}
          </button>
        </div>
        <p className="inline-status" id="visionSettingsStatus">
          {text["visionSettingsStatus"] ?? <></>}
        </p>
        <div className="info-card">
          <span className="info-card__label">{"Кэш изображений профиля"}</span>
          <strong id="visionCacheSummary">
            {text["visionCacheSummary"] ?? <>{"Нет данных"}</>}
          </strong>
        </div>
        <div className="button-row">
          <button
            className="button button--ghost"
            id="refreshVisionCacheButton"
            type="button"
            onClick={() => onAction("refreshVisionCacheButton")}
          >
            {"Обновить кэш"}
          </button>
          <button
            className="button button--ghost"
            id="cleanupVisionOrphansButton"
            type="button"
            onClick={() => onAction("cleanupVisionOrphansButton")}
          >
            {"Удалить orphan-файлы"}
          </button>
          <button
            className="button button--ghost"
            id="cleanupVisionCacheButton"
            type="button"
            onClick={() => onAction("cleanupVisionCacheButton")}
          >
            {"Очистить кэш профиля"}
          </button>
        </div>
        <p className="subtle">
          {"Активные задачи пропускаются при очистке. История сообщений не получает binary/base64."}
        </p>
      </section>
    </>
  );
}
