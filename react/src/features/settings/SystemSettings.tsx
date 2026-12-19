import type { SettingsPanelProps } from "./types";

export function SystemSettings({
  values,
  expanded,
  text,
  slots,
  onChange,
  onAction,
}: SettingsPanelProps) {
  return (
    <>
      <section className="settings-group" data-settings-tab-panel="system">
        <label className="field">
          <span className="field__label">{"Тайм-аут ожидания поиска в базе (секунды)"}</span>
          <input
            id="knowledgeSearchWaitSeconds"
            className="field__control"
            type="number"
            min="1"
            max="86400"
            step="1"
            value={String(values["knowledgeSearchWaitSeconds"] ?? "")}
            onChange={(event) => onChange("knowledgeSearchWaitSeconds", event.target.value)}
          />
          <span className="field__hint">
            {
              "Через этот интервал спросим, продолжать ли ожидание. Поиск продолжается до результата или вашей отмены. Сохраняется автоматически в этом браузере; применяется к следующему поиску."
            }
          </span>
        </label>
      </section>
      <section className="settings-group model-transfer" data-settings-tab-panel="system">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"Перенос"}</p>
            <h4>{"Экспорт и импорт моделей"}</h4>
          </div>
        </div>
        <p className="subtle">
          {"Создайте один файл "}
          <code>{".localcortex-models"}</code>
          {" и перенесите его на другой компьютер любым способом."}
        </p>
        <p className="subtle">
          {
            "Bundle переносит веса и provider-данные, но не платформенные runtime и исполняемые файлы. На новом устройстве Ollama, whisper.cpp/faster-whisper и Piper подготавливаются локально."
          }
        </p>
        <div className="button-row">
          <button
            className="button button--primary"
            id="exportModelsButton"
            disabled={expanded.modelTransferActive}
            type="button"
            onClick={() => onAction("exportModelsButton")}
          >
            {"Экспорт моделей"}
          </button>
          <button
            className="button button--ghost"
            id="importModelsButton"
            disabled={expanded.modelTransferActive}
            type="button"
            onClick={() => onAction("importModelsButton")}
          >
            {"Импорт моделей"}
          </button>
          <input
            id="importModelsInput"
            type="file"
            accept=".localcortex-models"
            hidden={!expanded["importModelsInput"]}
            style={{ display: expanded["importModelsInput"] ? undefined : "none" }}
          />
          <button
            className="button button--ghost"
            id="cancelModelTransferButton"
            type="button"
            hidden={!expanded["cancelModelTransferButton"]}
            style={{ display: expanded["cancelModelTransferButton"] ? undefined : "none" }}
            onClick={() => onAction("cancelModelTransferButton")}
          >
            {"Отменить"}
          </button>
        </div>
        <p className="inline-status" id="modelTransferStatus" aria-live="polite">
          {text["modelTransferStatus"] ?? <></>}
        </p>
        <div className="model-transfer__uploads">
          <div>
            <p className="field__label">{"Временные архивы импорта"}</p>
            <p className="subtle" id="modelTransferUploadsSummary" aria-live="polite">
              {text["modelTransferUploadsSummary"] ?? <>{"Проверяю хранилище…"}</>}
            </p>
          </div>
          <button
            className="button button--ghost"
            id="cleanupModelTransferUploadsButton"
            disabled={expanded.modelTransferActive}
            type="button"
            onClick={() => onAction("cleanupModelTransferUploadsButton")}
          >
            {"Очистить архивы"}
          </button>
        </div>
        <p className="subtle">
          {
            "После импорта архив удаляется автоматически. Эта очистка удаляет только оставшиеся временные файлы "
          }
          <code>{".localcortex-models"}</code>
          {", а не установленные модели."}
        </p>
      </section>
      <section className="settings-group" data-settings-tab-panel="system">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"Хранилище"}</p>
            <h4>{"Пути моделей"}</h4>
          </div>
        </div>
        <label className="field">
          <span className="field__label">{"Базовая папка моделей"}</span>
          <input
            id="modelsDirInput"
            className="field__control"
            type="text"
            placeholder="models"
            value={String(values["modelsDirInput"] ?? "")}
            onChange={(event) => onChange("modelsDirInput", event.target.value)}
          />
        </label>
        <div className="button-row">
          <button
            className="button button--ghost"
            id="applyModelsDirButton"
            type="button"
            onClick={() => onAction("applyModelsDirButton")}
          >
            {"Сохранить путь"}
          </button>
          <button
            className="button button--ghost"
            id="moveModelsDirButton"
            type="button"
            onClick={() => onAction("moveModelsDirButton")}
          >
            {"Перенести данные"}
          </button>
        </div>
      </section>
      <section className="settings-group" data-settings-tab-panel="system">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"Загрузки"}</p>
            <h4>{"Активные операции с моделями"}</h4>
          </div>
        </div>
        <div className="download-list" id="downloadList">
          {slots["downloadList"]}
        </div>
      </section>
      <section
        className="settings-group settings-group--maintenance"
        data-settings-tab-panel="system"
      >
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"Сервис"}</p>
            <h4>{"Обслуживание"}</h4>
          </div>
        </div>
        <div className="maintenance-stack">
          <div className="maintenance-panel">
            <div className="maintenance-panel__copy">
              <span className="maintenance-panel__label">{"База данных"}</span>
              <strong>{"Очистка данных"}</strong>
              <p>
                {
                  "Удаляет осиротевшие записи. Полный сброс удаляет данные приложения и позволяет выбрать, удалять ли скачанные модели."
                }
              </p>
            </div>
            <div className="button-row maintenance-panel__actions">
              <button
                className="button button--ghost"
                id="cleanupDatabaseButton"
                type="button"
                onClick={() => onAction("cleanupDatabaseButton")}
              >
                {"Очистить мусор"}
              </button>
              <button
                className="button button--danger"
                id="resetDatabaseButton"
                type="button"
                onClick={() => onAction("resetDatabaseButton")}
              >
                {"Полная очистка"}
              </button>
            </div>
            <p className="inline-status" id="databaseStatus">
              {text["databaseStatus"] ?? <></>}
            </p>
          </div>
          <div className="maintenance-panel maintenance-panel--runtime">
            <div className="maintenance-panel__copy">
              <span className="maintenance-panel__label">{"Приложение"}</span>
              <strong>{"Backend localCortex"}</strong>
              <p>
                {
                  "Перезапуск применяет свежий backend-код без поиска процесса в терминале. Остановка выключит API; для нового старта понадобится launcher или ручной запуск."
                }
              </p>
            </div>
            <div className="button-row maintenance-panel__actions">
              <button
                className="button button--ghost"
                id="restartBackendButton"
                type="button"
                onClick={() => onAction("restartBackendButton")}
              >
                {"Перезапустить backend"}
              </button>
              <button
                className="button button--danger"
                id="shutdownButton"
                type="button"
                onClick={() => onAction("shutdownButton")}
              >
                {"Остановить приложение"}
              </button>
            </div>
            <p className="inline-status" id="appRuntimeStatus">
              {text["appRuntimeStatus"] ?? <></>}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
