import { Select } from "../../components/Select";
import type { SettingsPanelProps } from "./types";

export function ProfileSettings({
  values,
  options,
  expanded,
  text,
  onChange,
  onAction,
}: SettingsPanelProps) {
  const creating = !!expanded.profileNameField;
  const selected =
    !!values.profileManagementSelect && values.profileManagementSelect !== "__create__";
  const profileCount = (options.profileManagementSelect || []).filter(
    (option) => option.value !== "__create__",
  ).length;
  return (
    <>
      <section className="settings-group" data-settings-tab-panel="profile">
        <div className="settings-group__header">
          <div>
            <p className="eyebrow">{"Профили"}</p>
            <h4>{"Управление профилями"}</h4>
          </div>
        </div>
        <div className="info-card">
          <span className="info-card__label">{"Активный профиль"}</span>
          <strong id="activeProfileSummary">
            {text["activeProfileSummary"] ?? <>{"Не выбран"}</>}
          </strong>
        </div>
        <label className="field">
          <span className="field__label">{"Профиль"}</span>
          <Select
            id="profileManagementSelect"
            className="field__control"
            value={String(values["profileManagementSelect"] ?? "")}
            onChange={(event) => onChange("profileManagementSelect", event.target.value)}
          >
            {options["profileManagementSelect"] ? (
              options["profileManagementSelect"]!.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            ) : (
              <></>
            )}
          </Select>
        </label>
        <div className="button-row">
          {creating ? (
            <button
              className="button button--primary"
              id="createProfileButton"
              type="button"
              disabled={!String(values.profileNameInput || "").trim()}
              onClick={() => onAction("createProfileButton")}
            >
              {"Создать профиль"}
            </button>
          ) : (
            <>
              <button
                className="button button--ghost"
                id="saveProfileSystemPromptButton"
                type="button"
                disabled={!selected}
                onClick={() => onAction("saveProfileSystemPromptButton")}
              >
                {"Сохранить профиль"}
              </button>
              <button
                className="button button--ghost"
                id="deleteProfileButton"
                type="button"
                disabled={!selected || profileCount <= 1}
                onClick={() => onAction("deleteProfileButton")}
              >
                {"Удалить текущий"}
              </button>
            </>
          )}
        </div>
        <label
          className="field"
          id="profileNameField"
          hidden={!expanded["profileNameField"]}
          style={{ display: expanded["profileNameField"] ? undefined : "none" }}
        >
          <span className="field__label">{"Название нового профиля"}</span>
          <input
            id="profileNameInput"
            className="field__control"
            type="text"
            placeholder="Например: Основной"
            value={String(values["profileNameInput"] ?? "")}
            onChange={(event) => onChange("profileNameInput", event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field__label">{"Описание профиля"}</span>
          <input
            id="profileDescriptionInput"
            className="field__control"
            type="text"
            placeholder="Необязательно"
            value={String(values["profileDescriptionInput"] ?? "")}
            onChange={(event) => onChange("profileDescriptionInput", event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field__label">{"Системный промпт профиля"}</span>
          <textarea
            id="profileSystemPromptInput"
            className="field__control field__control--textarea"
            rows={5}
            placeholder="Необязательно. Например: отвечай как {придуйма роль/должность/что-то еще}, и/или опирайся на RAG и не выдумывай факты."
            value={String(values["profileSystemPromptInput"] ?? "")}
            onChange={(event) => onChange("profileSystemPromptInput", event.target.value)}
          ></textarea>
        </label>
        <p className="inline-status" id="profileStatus">
          {text["profileStatus"] ?? <></>}
        </p>
      </section>
    </>
  );
}
