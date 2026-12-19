import { Select } from "../../components/Select";
import type { SettingsPanelProps } from "./types";

export function LlmSettings({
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
      <section className="settings-group" data-settings-tab-panel="models">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"LLM · текст"}</p>
            <h4>{"Модели и параметры LLM"}</h4>
          </div>
        </div>
        <div className="download-list">{slots.chatDownloads}</div>
        <label className="field field--checkbox generation-toggle-card">
          <input
            id="streamingEnabledToggle"
            type="checkbox"
            aria-describedby="streamingEnabledDescription"
            checked={Boolean(values["streamingEnabledToggle"])}
            onChange={(event) => onChange("streamingEnabledToggle", event.target.checked)}
          />
          <span className="generation-toggle-card__body">
            <span className="generation-toggle-card__eyebrow">{"Generation"}</span>
            <span className="generation-toggle-card__title">{"Стриминг ответов"}</span>
            <span className="generation-toggle-card__text" id="streamingEnabledDescription">
              {"Показывать ответ модели по мере генерации, а не ждать полный результат."}
            </span>
          </span>
        </label>
        <label className="field field--checkbox">
          <input
            id="chatConsoleDiagnosticsToggle"
            type="checkbox"
            checked={Boolean(values["chatConsoleDiagnosticsToggle"])}
            onChange={(event) => onChange("chatConsoleDiagnosticsToggle", event.target.checked)}
          />
          <span className="field__checkbox-copy">
            <strong>{"Выводить диагностику чата в консоль"}</strong>
            <small>
              {
                "По умолчанию выключено. При включении показывает модель, режим thinking, длительность, токены и код/канал ошибки; тексты запросов и ответов не записываются."
              }
            </small>
          </span>
        </label>
        <label className="field">
          <span className="field__label">{"LLM модель"}</span>
          <Select
            id="llmModelSelect"
            className="field__control"
            value={String(values["llmModelSelect"] ?? "")}
            onChange={(event) => onChange("llmModelSelect", event.target.value)}
          >
            {options["llmModelSelect"] ? (
              options["llmModelSelect"]!.map((option) => (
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
            className="button button--ghost"
            id="refreshModelsButton"
            type="button"
            onClick={() => onAction("refreshModelsButton")}
          >
            {"Обновить список"}
          </button>
          <button
            className="button button--ghost"
            id="deleteModelButton"
            disabled={!expanded.selectedModelInstalled}
            type="button"
            onClick={() => onAction("deleteModelButton")}
          >
            {"Удалить текущую"}
          </button>
        </div>
        <div className="chip-list" id="recommendedModels"></div>
        <div className="library-block">
          <button
            className="library-toggle"
            id="chatLibraryToggle"
            type="button"
            aria-expanded={Boolean(expanded["chatLibraryPanel"])}
            aria-controls="chatLibraryPanel"
            onClick={() => onAction("chatLibraryToggle")}
          >
            <span className="library-toggle__copy">
              <span className="library-toggle__title">{"Библиотека LLM-моделей"}</span>
              <span className="library-toggle__meta" id="chatLibraryMeta">
                {text["chatLibraryMeta"] ?? <>{"Свернуто"}</>}
              </span>
            </span>
            <span className="library-toggle__icon" aria-hidden="true">
              {"⌄"}
            </span>
          </button>
          <div
            className="library-panel"
            id="chatLibraryPanel"
            hidden={!expanded["chatLibraryPanel"]}
            style={{ display: expanded["chatLibraryPanel"] ? undefined : "none" }}
          >
            <div className="model-library" id="chatModelLibrary">
              {slots["chatModelLibrary"]}
            </div>
          </div>
        </div>
        <div className="info-card">
          <span className="info-card__label">{"Применяется к"}</span>
          <strong id="modelSettingsSummary">
            {text["modelSettingsSummary"] ?? <>{"Профиль и модель не выбраны"}</>}
          </strong>
        </div>
        <div className="settings-grid">
          <label className="field">
            <span className="field__label">{"Temperature"}</span>
            <input
              id="temperatureInput"
              className="field__control"
              type="number"
              min="0"
              max="2"
              step="0.01"
              placeholder="0.25"
              value={String(values["temperatureInput"] ?? "")}
              onChange={(event) => onChange("temperatureInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"История чата, пар сообщений"}</span>
            <input
              id="memTurnsInput"
              className="field__control"
              type="number"
              min="0"
              max="100"
              step="1"
              placeholder="6"
              value={String(values["memTurnsInput"] ?? "")}
              onChange={(event) => onChange("memTurnsInput", event.target.value)}
            />
            <span className="field__description">
              {
                "Только текущий чат. Одна пара — сообщение пользователя и завершённый ответ ассистента; 0 отключает историю."
              }
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Output tokens"}</span>
            <input
              id="maxTokensInput"
              className="field__control"
              type="number"
              min="1"
              step="1"
              placeholder="512"
              value={String(values["maxTokensInput"] ?? "")}
              onChange={(event) => onChange("maxTokensInput", event.target.value)}
            />
          </label>
          <label
            className="field"
            id="ollamaThinkField"
            hidden={!expanded["ollamaThinkField"]}
            style={{ display: expanded["ollamaThinkField"] ? undefined : "none" }}
          >
            <span className="field__label">{"Thinking — режим / уровень"}</span>
            <Select
              id="ollamaThinkSelect"
              className="field__control"
              aria-describedby="ollamaThinkDescription"
              value={String(values["ollamaThinkSelect"] ?? "")}
              onChange={(event) => onChange("ollamaThinkSelect", event.target.value)}
            >
              {options["ollamaThinkSelect"] ? (
                options["ollamaThinkSelect"]!.map((option) => (
                  <option key={option.value} value={option.value} disabled={option.disabled}>
                    {option.label}
                  </option>
                ))
              ) : (
                <></>
              )}
            </Select>
            <span className="field__description" id="ollamaThinkDescription">
              {
                "Режим рассуждения модели, не видимость trace. Auto использует значение Ollama по умолчанию. Trace открывается отдельно через >_ у ответа."
              }
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Thinking tokens"}</span>
            <input
              id="thinkingTokensInput"
              className="field__control"
              type="number"
              min="2048"
              max="32768"
              step="1"
              placeholder="4096"
              value={String(values["thinkingTokensInput"] ?? "")}
              onChange={(event) => onChange("thinkingTokensInput", event.target.value)}
            />
            <span className="field__description">
              {
                "По умолчанию 4096, минимум 2048. Output tokens — отдельный лимит финального ответа."
              }
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Макс. токенов контекста"}</span>
            <input
              id="numCtxInput"
              className="field__control"
              type="number"
              min="1"
              step="1"
              placeholder="32768"
              value={String(values["numCtxInput"] ?? "")}
              onChange={(event) => onChange("numCtxInput", event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{"Override удержания модели"}</span>
            <span className="keep-alive-control">
              <input
                id="ollamaKeepAliveInput"
                className="field__control"
                type="number"
                min="0"
                step="1"
                placeholder="1"
                value={String(values["ollamaKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("ollamaKeepAliveInput", event.target.value)}
              />
              <Select
                id="ollamaKeepAliveUnitSelect"
                className="field__control"
                value={String(values["ollamaKeepAliveUnitSelect"] ?? "")}
                onChange={(event) => onChange("ollamaKeepAliveUnitSelect", event.target.value)}
              >
                {options["ollamaKeepAliveUnitSelect"] ? (
                  options["ollamaKeepAliveUnitSelect"]!.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="s">{"сек"}</option>
                    <option value="m">{"мин"}</option>
                    <option value="h">{"час"}</option>
                  </>
                )}
              </Select>
            </span>
          </label>
        </div>
        <div className="info-card">
          <span className="info-card__label">{"Resident-модели Ollama"}</span>
          <strong>
            {
              "Лимит применяется только к target-моделям localCortex. Router qwen3:0.6b живёт отдельно."
            }
          </strong>
        </div>
        <div className="settings-grid">
          <label className="field">
            <span className="field__label">{"Максимум target-моделей в памяти"}</span>
            <Select
              id="maxResidentTargetModelsSelect"
              className="field__control"
              value={String(values["maxResidentTargetModelsSelect"] ?? "")}
              onChange={(event) => onChange("maxResidentTargetModelsSelect", event.target.value)}
            >
              {options["maxResidentTargetModelsSelect"] ? (
                options["maxResidentTargetModelsSelect"]!.map((option) => (
                  <option key={option.value} value={option.value} disabled={option.disabled}>
                    {option.label}
                  </option>
                ))
              ) : (
                <>
                  <option value="1">{"1 — экономно"}</option>
                  <option value="2">{"2 — рекомендовано"}</option>
                  <option value="3">{"3 — расширенно"}</option>
                  <option value="4">{"4 — высокий риск"}</option>
                  <option value="5">{"5 — сервер"}</option>
                </>
              )}
            </Select>
          </label>
          <label className="field field--checkbox">
            <input
              id="allowLightWithHeavyToggle"
              type="checkbox"
              checked={Boolean(values["allowLightWithHeavyToggle"])}
              onChange={(event) => onChange("allowLightWithHeavyToggle", event.target.checked)}
            />
            <span>{"Разрешить light рядом с heavy"}</span>
          </label>
          <label className="field field--checkbox">
            <input
              id="singleLargeTargetModelToggle"
              type="checkbox"
              checked={Boolean(values["singleLargeTargetModelToggle"])}
              onChange={(event) => onChange("singleLargeTargetModelToggle", event.target.checked)}
            />
            <span>{"Одна medium/code/heavy модель в памяти"}</span>
          </label>
          <label className="field field--checkbox">
            <input
              id="preloadManualSelectToggle"
              type="checkbox"
              checked={Boolean(values["preloadManualSelectToggle"])}
              onChange={(event) => onChange("preloadManualSelectToggle", event.target.checked)}
            />
            <span>{"Preload модели при ручном выборе"}</span>
          </label>
          <label className="field">
            <span className="field__label">{"Auto target keep_alive"}</span>
            <span className="keep-alive-control">
              <input
                id="autoTargetKeepAliveInput"
                className="field__control"
                type="number"
                min="0"
                step="1"
                placeholder="4"
                value={String(values["autoTargetKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("autoTargetKeepAliveInput", event.target.value)}
              />
              <Select
                id="autoTargetKeepAliveUnitSelect"
                className="field__control"
                value={String(values["autoTargetKeepAliveUnitSelect"] ?? "")}
                onChange={(event) => onChange("autoTargetKeepAliveUnitSelect", event.target.value)}
              >
                {options["autoTargetKeepAliveUnitSelect"] ? (
                  options["autoTargetKeepAliveUnitSelect"]!.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="s">{"сек"}</option>
                    <option value="m">{"мин"}</option>
                    <option value="h">{"час"}</option>
                  </>
                )}
              </Select>
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Manual keep_alive"}</span>
            <span className="keep-alive-control">
              <input
                id="manualKeepAliveInput"
                className="field__control"
                type="number"
                min="0"
                step="1"
                placeholder="4"
                value={String(values["manualKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("manualKeepAliveInput", event.target.value)}
              />
              <Select
                id="manualKeepAliveUnitSelect"
                className="field__control"
                value={String(values["manualKeepAliveUnitSelect"] ?? "")}
                onChange={(event) => onChange("manualKeepAliveUnitSelect", event.target.value)}
              >
                {options["manualKeepAliveUnitSelect"] ? (
                  options["manualKeepAliveUnitSelect"]!.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="s">{"сек"}</option>
                    <option value="m">{"мин"}</option>
                    <option value="h">{"час"}</option>
                  </>
                )}
              </Select>
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Code keep_alive"}</span>
            <span className="keep-alive-control">
              <input
                id="codeKeepAliveInput"
                className="field__control"
                type="number"
                min="0"
                step="1"
                placeholder="2"
                value={String(values["codeKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("codeKeepAliveInput", event.target.value)}
              />
              <Select
                id="codeKeepAliveUnitSelect"
                className="field__control"
                value={String(values["codeKeepAliveUnitSelect"] ?? "")}
                onChange={(event) => onChange("codeKeepAliveUnitSelect", event.target.value)}
              >
                {options["codeKeepAliveUnitSelect"] ? (
                  options["codeKeepAliveUnitSelect"]!.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="s">{"сек"}</option>
                    <option value="m">{"мин"}</option>
                    <option value="h">{"час"}</option>
                  </>
                )}
              </Select>
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Heavy keep_alive"}</span>
            <span className="keep-alive-control">
              <input
                id="heavyKeepAliveInput"
                className="field__control"
                type="number"
                min="0"
                step="1"
                placeholder="60"
                value={String(values["heavyKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("heavyKeepAliveInput", event.target.value)}
              />
              <Select
                id="heavyKeepAliveUnitSelect"
                className="field__control"
                value={String(values["heavyKeepAliveUnitSelect"] ?? "")}
                onChange={(event) => onChange("heavyKeepAliveUnitSelect", event.target.value)}
              >
                {options["heavyKeepAliveUnitSelect"] ? (
                  options["heavyKeepAliveUnitSelect"]!.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="s">{"сек"}</option>
                    <option value="m">{"мин"}</option>
                    <option value="h">{"час"}</option>
                  </>
                )}
              </Select>
            </span>
          </label>
          <label className="field">
            <span className="field__label">{"Router keep_alive"}</span>
            <span className="keep-alive-control">
              <input
                id="routerKeepAliveInput"
                className="field__control"
                type="number"
                min="0"
                step="1"
                placeholder="2"
                value={String(values["routerKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("routerKeepAliveInput", event.target.value)}
              />
              <Select
                id="routerKeepAliveUnitSelect"
                className="field__control"
                value={String(values["routerKeepAliveUnitSelect"] ?? "")}
                onChange={(event) => onChange("routerKeepAliveUnitSelect", event.target.value)}
              >
                {options["routerKeepAliveUnitSelect"] ? (
                  options["routerKeepAliveUnitSelect"]!.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="s">{"сек"}</option>
                    <option value="m">{"мин"}</option>
                    <option value="h">{"час"}</option>
                  </>
                )}
              </Select>
            </span>
          </label>
          <label className="field field--checkbox">
            <input
              id="showRouterThinkingToggle"
              type="checkbox"
              checked={Boolean(values["showRouterThinkingToggle"])}
              onChange={(event) => onChange("showRouterThinkingToggle", event.target.checked)}
            />
            <span className="field__checkbox-copy">
              <span>{"Показывать Thinking у Auto / Smart Router"}</span>
              <small>
                {"На главном экране добавляет switch для router в меню выбора моделей."}
              </small>
            </span>
          </label>
        </div>
        <div className="residency-help-row">
          <button
            className="model-info-button residency-help-button"
            type="button"
            aria-label="Инструкция по настройке resident-моделей"
            data-tooltip="Рекомендация для MacBook Pro 16GB:\n- Максимум target-моделей: 1.\n- При ручном выборе новая target-модель выгружает предыдущую.\n- Manual keep_alive: минимум 5 минут.\n- Auto target keep_alive: 4–6 минут, если часто продолжаете диалог.\n- Router qwen3:0.6b: 2 минуты, в лимит target-моделей не входит.\n- Preload включайте только если хотите загружать модель сразу при ручном выборе."
          >
            {"?"}
          </button>
        </div>
        <div className="button-row">
          <button
            className="button button--primary"
            id="saveModelSettingsButton"
            disabled={!expanded.modelSettingsReady}
            type="button"
            onClick={() => onAction("saveModelSettingsButton")}
          >
            {"Сохранить"}
          </button>
          <button
            className="button button--ghost"
            id="resetModelSettingsButton"
            disabled={!expanded.modelSettingsReady}
            type="button"
            onClick={() => onAction("resetModelSettingsButton")}
          >
            {"Сбросить к умолчанию"}
          </button>
        </div>
        <p className="inline-status" id="modelSettingsStatus">
          {text["modelSettingsStatus"] ?? <></>}
        </p>
        <details className="ollama-installer">
          <summary className="ollama-installer__summary" id="ollamaInstallerTitle">
            <span>
              <span className="eyebrow">{"Установка · Только Ollama LLM"}</span>
              <span className="ollama-installer__title">{"Добавить чат-модель"}</span>
            </span>
            <span className="subtle" id="ollamaInstallerActivity" aria-live="polite"></span>
          </summary>
          <div className="ollama-installer__content">
            <label className="field" htmlFor="downloadModelInput">
              <span className="field__label">{"Имя модели или команда установки Ollama"}</span>
              <textarea
                id="downloadModelInput"
                className="field__control"
                rows={3}
                maxLength={1024}
                spellCheck={false}
                aria-describedby="ollamaInstallerHelp ollamaInstallerStatus"
                placeholder="ollama pull model:tag"
                value={String(values["downloadModelInput"] ?? "")}
                onChange={(event) => onChange("downloadModelInput", event.target.value)}
              ></textarea>
            </label>
            <p className="subtle" id="ollamaInstallerHelp">
              {
                "Укажите имя модели или команду ollama pull <модель>. Команду ollama run добавлять не нужно; если она есть во вставленном блоке, установщик её проигнорирует. После загрузки совместимая chat-модель появится в общем списке — выберите её вручную. LLM и Vision используют общее хранилище Ollama. Другие команды и shell-скрипты не поддерживаются."
              }
            </p>
            <div className="button-row">
              <button
                className="button button--primary"
                id="downloadModelButton"
                type="button"
                onClick={() => onAction("downloadModelButton")}
              >
                {"Скачать модель"}
              </button>
            </div>
            <p className="inline-status" id="ollamaInstallerStatus" role="status">
              {text["ollamaInstallerStatus"] ?? <></>}
            </p>
            <div
              className="ollama-installer__downloads"
              id="ollamaInstallerDownloads"
              aria-label="Загрузки Ollama"
            >
              {slots["ollamaInstallerDownloads"]}
            </div>
          </div>
        </details>
      </section>
    </>
  );
}
