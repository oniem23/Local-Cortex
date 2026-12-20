import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import downloadStyles from "./SettingsDownloads.module.css";
import fields from "../../components/Fields.module.css";
import maintenanceStyles from "./Maintenance.module.css";
import settingsGroup from "./SettingsGroup.module.css";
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
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="system"
      >
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>
            {"Тайм-аут ожидания поиска в базе (секунды)"}
          </span>
          <input
            id="knowledgeSearchWaitSeconds"
            className={[fields["field__control"]].join(" ")}
            type="number"
            min="1"
            max="86400"
            step="1"
            value={String(values["knowledgeSearchWaitSeconds"] ?? "")}
            onChange={(event) => onChange("knowledgeSearchWaitSeconds", event.target.value)}
          />
          <span>
            {
              "Через этот интервал спросим, продолжать ли ожидание. Поиск продолжается до результата или вашей отмены. Сохраняется автоматически в этом браузере; применяется к следующему поиску."
            }
          </span>
        </label>
      </section>
      <section
        className={[settingsGroup["settings-group"], downloadStyles["model-transfer"]].join(" ")}
        data-settings-tab-panel="system"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"Перенос"}</p>
            <h4>{"Экспорт и импорт моделей"}</h4>
          </div>
        </div>
        <p className={[typography["subtle"]].join(" ")}>
          {"Создайте один файл "}
          <code>{".localcortex-models"}</code>
          {" и перенесите его на другой компьютер любым способом."}
        </p>
        <p className={[typography["subtle"]].join(" ")}>
          {
            "Bundle переносит веса и provider-данные, но не платформенные runtime и исполняемые файлы. На новом устройстве Ollama, whisper.cpp/faster-whisper и Piper подготавливаются локально."
          }
        </p>
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--primary"]].join(" ")}
            id="exportModelsButton"
            disabled={expanded.modelTransferActive}
            type="button"
            onClick={() => onAction("exportModelsButton")}
          >
            {"Экспорт моделей"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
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
          />
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="cancelModelTransferButton"
            type="button"
            hidden={!expanded["cancelModelTransferButton"]}
            onClick={() => onAction("cancelModelTransferButton")}
          >
            {"Отменить"}
          </button>
        </div>
        <p
          className={[typography["inline-status"]].join(" ")}
          id="modelTransferStatus"
          aria-live="polite"
        >
          {text["modelTransferStatus"] ?? <></>}
        </p>
        <div data-model-transfer-uploads className={downloadStyles["model-transfer__uploads"]}>
          <div>
            <p className={[fields["field__label"]].join(" ")}>{"Временные архивы импорта"}</p>
            <p
              className={[typography["subtle"]].join(" ")}
              id="modelTransferUploadsSummary"
              aria-live="polite"
            >
              {text["modelTransferUploadsSummary"] ?? <>{"Проверяю хранилище…"}</>}
            </p>
          </div>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="cleanupModelTransferUploadsButton"
            disabled={expanded.modelTransferActive}
            type="button"
            onClick={() => onAction("cleanupModelTransferUploadsButton")}
          >
            {"Очистить архивы"}
          </button>
        </div>
        <p className={[typography["subtle"]].join(" ")}>
          {
            "После импорта архив удаляется автоматически. Эта очистка удаляет только оставшиеся временные файлы "
          }
          <code>{".localcortex-models"}</code>
          {", а не установленные модели."}
        </p>
      </section>
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="system"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"Хранилище"}</p>
            <h4>{"Пути моделей"}</h4>
          </div>
        </div>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"Базовая папка моделей"}</span>
          <input
            id="modelsDirInput"
            className={[fields["field__control"]].join(" ")}
            type="text"
            placeholder="models"
            value={String(values["modelsDirInput"] ?? "")}
            onChange={(event) => onChange("modelsDirInput", event.target.value)}
          />
        </label>
        <div className={[controls["button-row"]].join(" ")}>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="applyModelsDirButton"
            type="button"
            onClick={() => onAction("applyModelsDirButton")}
          >
            {"Сохранить путь"}
          </button>
          <button
            className={[controls["button"], controls["button--ghost"]].join(" ")}
            id="moveModelsDirButton"
            type="button"
            onClick={() => onAction("moveModelsDirButton")}
          >
            {"Перенести данные"}
          </button>
        </div>
      </section>
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="system"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"Загрузки"}</p>
            <h4>{"Активные операции с моделями"}</h4>
          </div>
        </div>
        <div className={[downloadStyles["download-list"]].join(" ")} id="downloadList">
          {slots["downloadList"]}
        </div>
      </section>
      <section
        className={[
          settingsGroup["settings-group"],
          settingsGroup["settings-group--maintenance"],
        ].join(" ")}
        data-settings-tab-panel="system"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"Сервис"}</p>
            <h4>{"Обслуживание"}</h4>
          </div>
        </div>
        <div className={[maintenanceStyles["maintenance-stack"]].join(" ")}>
          <div className={[maintenanceStyles["maintenance-panel"]].join(" ")}>
            <div className={[maintenanceStyles["maintenance-panel__copy"]].join(" ")}>
              <span className={[maintenanceStyles["maintenance-panel__label"]].join(" ")}>
                {"База данных"}
              </span>
              <strong>{"Очистка данных"}</strong>
              <p>
                {
                  "Удаляет осиротевшие записи. Полный сброс удаляет данные приложения и позволяет выбрать, удалять ли скачанные модели."
                }
              </p>
            </div>
            <div
              className={[
                controls["button-row"],
                maintenanceStyles["maintenance-panel__actions"],
              ].join(" ")}
            >
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                id="cleanupDatabaseButton"
                type="button"
                onClick={() => onAction("cleanupDatabaseButton")}
              >
                {"Очистить мусор"}
              </button>
              <button
                className={[controls["button"], controls["button--danger"]].join(" ")}
                id="resetDatabaseButton"
                type="button"
                onClick={() => onAction("resetDatabaseButton")}
              >
                {"Полная очистка"}
              </button>
            </div>
            <p className={[typography["inline-status"]].join(" ")} id="databaseStatus">
              {text["databaseStatus"] ?? <></>}
            </p>
          </div>
          <div className={[maintenanceStyles["maintenance-panel"]].join(" ")}>
            <div className={[maintenanceStyles["maintenance-panel__copy"]].join(" ")}>
              <span className={[maintenanceStyles["maintenance-panel__label"]].join(" ")}>
                {"Приложение"}
              </span>
              <strong>{"Backend localCortex"}</strong>
              <p>
                {
                  "Перезапуск применяет свежий backend-код без поиска процесса в терминале. Остановка выключит API; для нового старта понадобится launcher или ручной запуск."
                }
              </p>
            </div>
            <div
              className={[
                controls["button-row"],
                maintenanceStyles["maintenance-panel__actions"],
              ].join(" ")}
            >
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                id="restartBackendButton"
                type="button"
                onClick={() => onAction("restartBackendButton")}
              >
                {"Перезапустить backend"}
              </button>
              <button
                className={[controls["button"], controls["button--danger"]].join(" ")}
                id="shutdownButton"
                type="button"
                onClick={() => onAction("shutdownButton")}
              >
                {"Остановить приложение"}
              </button>
            </div>
            <p className={[typography["inline-status"]].join(" ")} id="appRuntimeStatus">
              {text["appRuntimeStatus"] ?? <></>}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
