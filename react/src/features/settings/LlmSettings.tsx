import settingsCards from "./SettingsCards.module.css";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import settingsExtras from "./SettingsExtras.module.css";
import downloadStyles from "./SettingsDownloads.module.css";
import installerStyles from "./OllamaInstaller.module.css";
import modelLibraryStyles from "../model-library/ModelLibrary.module.css";
import libraryControls from "./LibraryControls.module.css";
import fields from "../../components/Fields.module.css";
import keepAlive from "./KeepAlive.module.css";
import settingsGrid from "./SettingsGrid.module.css";
import settingsGroup from "./SettingsGroup.module.css";
import { Switch } from "../../components/Switch";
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
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="models"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"LLM · текст"}</p>
            <h4>{"Модели и параметры LLM"}</h4>
          </div>
        </div>
        <div className={[downloadStyles["download-list"]].join(" ")}>{slots.chatDownloads}</div>
        <label
          className={[
            fields["field"],
            fields["field--checkbox"],
            settingsExtras["generation-toggle-card"],
          ].join(" ")}
        >
          <Switch
            id="streamingEnabledToggle"

            aria-describedby="streamingEnabledDescription"
            checked={Boolean(values["streamingEnabledToggle"])}
            onChange={(event) => onChange("streamingEnabledToggle", event.target.checked)}
          />
          <span className={[settingsExtras["generation-toggle-card__body"]].join(" ")}>
            <span className={[settingsExtras["generation-toggle-card__eyebrow"]].join(" ")}>
              {"Generation"}
            </span>
            <span className={[settingsExtras["generation-toggle-card__title"]].join(" ")}>
              {"Стриминг ответов"}
            </span>
            <span
              className={[settingsExtras["generation-toggle-card__text"]].join(" ")}
              id="streamingEnabledDescription"
            >
              {"Показывать ответ модели по мере генерации, а не ждать полный результат."}
            </span>
          </span>
        </label>
        <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
          <Switch
            id="chatConsoleDiagnosticsToggle"

            checked={Boolean(values["chatConsoleDiagnosticsToggle"])}
            onChange={(event) => onChange("chatConsoleDiagnosticsToggle", event.target.checked)}
          />
          <span className={[fields["field__checkbox-copy"]].join(" ")}>
            <strong>{"Выводить диагностику чата в консоль"}</strong>
            <small>
              {
                "По умолчанию выключено. При включении показывает модель, режим thinking, длительность, токены и код/канал ошибки; тексты запросов и ответов не записываются."
              }
            </small>
          </span>
        </label>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"LLM модель"}</span>
          <Select
            id="llmModelSelect"
            className={[fields["field__control"]].join(" ")}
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
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="refreshModelsButton"
            type="button"
            onClick={() => onAction("refreshModelsButton")}
          >
            {"Обновить список"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="deleteModelButton"
            disabled={!expanded.selectedModelInstalled}
            type="button"
            onClick={() => onAction("deleteModelButton")}
          >
            {"Удалить текущую"}
          </button>
        </div>
        <div className={[settingsCards["chip-list"]].join(" ")} id="recommendedModels"></div>
        <div className={[libraryControls["library-block"]].join(" ")}>
          <button
            className={[libraryControls["library-toggle"]].join(" ")}
            id="chatLibraryToggle"
            type="button"
            aria-expanded={Boolean(expanded["chatLibraryPanel"])}
            aria-controls="chatLibraryPanel"
            onClick={() => onAction("chatLibraryToggle")}
          >
            <span className={[libraryControls["library-toggle__copy"]].join(" ")}>
              <span className={[libraryControls["library-toggle__title"]].join(" ")}>
                {"Библиотека LLM-моделей"}
              </span>
              <span
                className={[libraryControls["library-toggle__meta"]].join(" ")}
                id="chatLibraryMeta"
              >
                {text["chatLibraryMeta"] ?? <>{"Свернуто"}</>}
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
            id="chatLibraryPanel"
            hidden={!expanded["chatLibraryPanel"]}
          >
            <div className={modelLibraryStyles["model-library"]} id="chatModelLibrary">
              {slots["chatModelLibrary"]}
            </div>
          </div>
        </div>
        <div className={[settingsCards["info-card"]].join(" ")}>
          <span className={[settingsCards["info-card__label"]].join(" ")}>{"Применяется к"}</span>
          <strong id="modelSettingsSummary">
            {text["modelSettingsSummary"] ?? <>{"Профиль и модель не выбраны"}</>}
          </strong>
        </div>
        <div className={[settingsGrid["settings-grid"]].join(" ")}>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Temperature"}</span>
            <input
              id="temperatureInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="0"
              max="2"
              step="0.01"
              placeholder="0.25"
              value={String(values["temperatureInput"] ?? "")}
              onChange={(event) => onChange("temperatureInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>
              {"История чата, пар сообщений"}
            </span>
            <input
              id="memTurnsInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="0"
              max="100"
              step="1"
              placeholder="6"
              value={String(values["memTurnsInput"] ?? "")}
              onChange={(event) => onChange("memTurnsInput", event.target.value)}
            />
            <span className={[fields["field__description"]].join(" ")}>
              {
                "Только текущий чат. Одна пара — сообщение пользователя и завершённый ответ ассистента; 0 отключает историю."
              }
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Output tokens"}</span>
            <input
              id="maxTokensInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              step="1"
              placeholder="512"
              value={String(values["maxTokensInput"] ?? "")}
              onChange={(event) => onChange("maxTokensInput", event.target.value)}
            />
          </label>
          <label
            className={[fields["field"]].join(" ")}
            id="ollamaThinkField"
            hidden={!expanded["ollamaThinkField"]}
          >
            <span className={[fields["field__label"]].join(" ")}>
              {"Thinking — режим / уровень"}
            </span>
            <Select
              id="ollamaThinkSelect"
              className={[fields["field__control"]].join(" ")}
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
            <span className={[fields["field__description"]].join(" ")} id="ollamaThinkDescription">
              {
                "Режим рассуждения модели, не видимость trace. Auto использует значение Ollama по умолчанию. Trace открывается отдельно через >_ у ответа."
              }
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Thinking tokens"}</span>
            <input
              id="thinkingTokensInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="2048"
              max="32768"
              step="1"
              placeholder="4096"
              value={String(values["thinkingTokensInput"] ?? "")}
              onChange={(event) => onChange("thinkingTokensInput", event.target.value)}
            />
            <span className={[fields["field__description"]].join(" ")}>
              {
                "По умолчанию 4096, минимум 2048. Output tokens — отдельный лимит финального ответа."
              }
            </span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Макс. токенов контекста"}</span>
            <input
              id="numCtxInput"
              className={[fields["field__control"]].join(" ")}
              type="number"
              min="1"
              step="1"
              placeholder="32768"
              value={String(values["numCtxInput"] ?? "")}
              onChange={(event) => onChange("numCtxInput", event.target.value)}
            />
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>
              {"Override удержания модели"}
            </span>
            <span data-keep-alive-control className={[keepAlive["keep-alive-control"]].join(" ")}>
              <input
                id="ollamaKeepAliveInput"
                className={[fields["field__control"]].join(" ")}
                type="number"
                min="0"
                step="1"
                placeholder="1"
                value={String(values["ollamaKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("ollamaKeepAliveInput", event.target.value)}
              />
              <Select
                id="ollamaKeepAliveUnitSelect"
                className={[fields["field__control"]].join(" ")}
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
        <div className={[settingsCards["info-card"]].join(" ")}>
          <span className={[settingsCards["info-card__label"]].join(" ")}>
            {"Resident-модели Ollama"}
          </span>
          <strong>
            {
              "Лимит применяется только к target-моделям localCortex. Router qwen3:0.6b живёт отдельно."
            }
          </strong>
        </div>
        <div className={[settingsGrid["settings-grid"]].join(" ")}>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>
              {"Максимум target-моделей в памяти"}
            </span>
            <Select
              id="maxResidentTargetModelsSelect"
              className={[fields["field__control"]].join(" ")}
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
          <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
            <Switch
              id="allowLightWithHeavyToggle"

              checked={Boolean(values["allowLightWithHeavyToggle"])}
              onChange={(event) => onChange("allowLightWithHeavyToggle", event.target.checked)}
            />
            <span>{"Разрешить light рядом с heavy"}</span>
          </label>
          <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
            <Switch
              id="singleLargeTargetModelToggle"

              checked={Boolean(values["singleLargeTargetModelToggle"])}
              onChange={(event) => onChange("singleLargeTargetModelToggle", event.target.checked)}
            />
            <span>{"Одна medium/code/heavy модель в памяти"}</span>
          </label>
          <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
            <Switch
              id="preloadManualSelectToggle"

              checked={Boolean(values["preloadManualSelectToggle"])}
              onChange={(event) => onChange("preloadManualSelectToggle", event.target.checked)}
            />
            <span>{"Preload модели при ручном выборе"}</span>
          </label>
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Auto target keep_alive"}</span>
            <span data-keep-alive-control className={[keepAlive["keep-alive-control"]].join(" ")}>
              <input
                id="autoTargetKeepAliveInput"
                className={[fields["field__control"]].join(" ")}
                type="number"
                min="0"
                step="1"
                placeholder="4"
                value={String(values["autoTargetKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("autoTargetKeepAliveInput", event.target.value)}
              />
              <Select
                id="autoTargetKeepAliveUnitSelect"
                className={[fields["field__control"]].join(" ")}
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
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Manual keep_alive"}</span>
            <span data-keep-alive-control className={[keepAlive["keep-alive-control"]].join(" ")}>
              <input
                id="manualKeepAliveInput"
                className={[fields["field__control"]].join(" ")}
                type="number"
                min="0"
                step="1"
                placeholder="4"
                value={String(values["manualKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("manualKeepAliveInput", event.target.value)}
              />
              <Select
                id="manualKeepAliveUnitSelect"
                className={[fields["field__control"]].join(" ")}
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
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Code keep_alive"}</span>
            <span data-keep-alive-control className={[keepAlive["keep-alive-control"]].join(" ")}>
              <input
                id="codeKeepAliveInput"
                className={[fields["field__control"]].join(" ")}
                type="number"
                min="0"
                step="1"
                placeholder="2"
                value={String(values["codeKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("codeKeepAliveInput", event.target.value)}
              />
              <Select
                id="codeKeepAliveUnitSelect"
                className={[fields["field__control"]].join(" ")}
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
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Heavy keep_alive"}</span>
            <span data-keep-alive-control className={[keepAlive["keep-alive-control"]].join(" ")}>
              <input
                id="heavyKeepAliveInput"
                className={[fields["field__control"]].join(" ")}
                type="number"
                min="0"
                step="1"
                placeholder="60"
                value={String(values["heavyKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("heavyKeepAliveInput", event.target.value)}
              />
              <Select
                id="heavyKeepAliveUnitSelect"
                className={[fields["field__control"]].join(" ")}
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
          <label className={[fields["field"]].join(" ")}>
            <span className={[fields["field__label"]].join(" ")}>{"Router keep_alive"}</span>
            <span data-keep-alive-control className={[keepAlive["keep-alive-control"]].join(" ")}>
              <input
                id="routerKeepAliveInput"
                className={[fields["field__control"]].join(" ")}
                type="number"
                min="0"
                step="1"
                placeholder="2"
                value={String(values["routerKeepAliveInput"] ?? "")}
                onChange={(event) => onChange("routerKeepAliveInput", event.target.value)}
              />
              <Select
                id="routerKeepAliveUnitSelect"
                className={[fields["field__control"]].join(" ")}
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
          <label className={[fields["field"], fields["field--checkbox"]].join(" ")}>
            <Switch
              id="showRouterThinkingToggle"

              checked={Boolean(values["showRouterThinkingToggle"])}
              onChange={(event) => onChange("showRouterThinkingToggle", event.target.checked)}
            />
            <span className={[fields["field__checkbox-copy"]].join(" ")}>
              <span>{"Показывать Thinking у Auto / Smart Router"}</span>
              <small>
                {"На главном экране добавляет switch для router в меню выбора моделей."}
              </small>
            </span>
          </label>
        </div>
        <div className={[settingsExtras["residency-help-row"]].join(" ")}>
          <button
            className={["model-info-button", settingsExtras["residency-help-button"]].join(" ")}
            type="button"
            aria-label="Инструкция по настройке resident-моделей"
            data-tooltip="Рекомендация для MacBook Pro 16GB:\n- Максимум target-моделей: 1.\n- При ручном выборе новая target-модель выгружает предыдущую.\n- Manual keep_alive: минимум 5 минут.\n- Auto target keep_alive: 4–6 минут, если часто продолжаете диалог.\n- Router qwen3:0.6b: 2 минуты, в лимит target-моделей не входит.\n- Preload включайте только если хотите загружать модель сразу при ручном выборе."
          >
            {"?"}
          </button>
        </div>
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--primary"]].join(" ")}
            id="saveModelSettingsButton"
            disabled={!expanded.modelSettingsReady}
            type="button"
            onClick={() => onAction("saveModelSettingsButton")}
          >
            {"Сохранить"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="resetModelSettingsButton"
            disabled={!expanded.modelSettingsReady}
            type="button"
            onClick={() => onAction("resetModelSettingsButton")}
          >
            {"Сбросить к умолчанию"}
          </button>
        </div>
        <p className={[typography["inline-status"]].join(" ")} id="modelSettingsStatus">
          {text["modelSettingsStatus"] ?? <></>}
        </p>
        <details data-ollama-installer className={[installerStyles["ollama-installer"]].join(" ")}>
          <summary
            className={[installerStyles["ollama-installer__summary"]].join(" ")}
            id="ollamaInstallerTitle"
          >
            <span>
              <span className={[typography["eyebrow"]].join(" ")}>
                {"Установка · Только Ollama LLM"}
              </span>
              <span className={[installerStyles["ollama-installer__title"]].join(" ")}>
                {"Добавить чат-модель"}
              </span>
            </span>
            <span
              className={[typography["subtle"]].join(" ")}
              id="ollamaInstallerActivity"
              aria-live="polite"
            ></span>
          </summary>
          <div className={[installerStyles["ollama-installer__content"]].join(" ")}>
            <label className={[fields["field"]].join(" ")} htmlFor="downloadModelInput">
              <span className={[fields["field__label"]].join(" ")}>
                {"Имя модели или команда установки Ollama"}
              </span>
              <textarea
                id="downloadModelInput"
                className={[fields["field__control"]].join(" ")}
                rows={3}
                maxLength={1024}
                spellCheck={false}
                aria-describedby="ollamaInstallerHelp ollamaInstallerStatus"
                placeholder="ollama pull model:tag"
                value={String(values["downloadModelInput"] ?? "")}
                onChange={(event) => onChange("downloadModelInput", event.target.value)}
              ></textarea>
            </label>
            <p className={[typography["subtle"]].join(" ")} id="ollamaInstallerHelp">
              {
                "Укажите имя модели или команду ollama pull <модель>. Команду ollama run добавлять не нужно; если она есть во вставленном блоке, установщик её проигнорирует. После загрузки совместимая chat-модель появится в общем списке — выберите её вручную. LLM и Vision используют общее хранилище Ollama. Другие команды и shell-скрипты не поддерживаются."
              }
            </p>
            <div className={[controls["button-row"]].join(" ")}>
              <button
                className={[controls["button"], controls["button--primary"]].join(" ")}
                id="downloadModelButton"
                type="button"
                onClick={() => onAction("downloadModelButton")}
              >
                {"Скачать модель"}
              </button>
            </div>
            <p
              className={[typography["inline-status"]].join(" ")}
              id="ollamaInstallerStatus"
              role="status"
            >
              {text["ollamaInstallerStatus"] ?? <></>}
            </p>
            <div
              className={[installerStyles["ollama-installer__downloads"]].join(" ")}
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
