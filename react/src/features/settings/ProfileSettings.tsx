import settingsCards from "./SettingsCards.module.css";
import typography from "./../../shared/Typography.module.css";
import controls from "../../shared/Controls.module.css";
import fields from "../../components/Fields.module.css";
import settingsGroup from "./SettingsGroup.module.css";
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
      <section
        className={[settingsGroup["settings-group"]].join(" ")}
        data-settings-tab-panel="profile"
      >
        <div className={[settingsGroup["settings-group__header"]].join(" ")}>
          <div>
            <p className={[typography["eyebrow"]].join(" ")}>{"Профили"}</p>
            <h4>{"Управление профилями"}</h4>
          </div>
        </div>
        <div className={[settingsCards["info-card"]].join(" ")}>
          <span className={[settingsCards["info-card__label"]].join(" ")}>
            {"Активный профиль"}
          </span>
          <strong id="activeProfileSummary">
            {text["activeProfileSummary"] ?? <>{"Не выбран"}</>}
          </strong>
        </div>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"Профиль"}</span>
          <Select
            id="profileManagementSelect"
            className={[fields["field__control"]].join(" ")}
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
        <div className={[controls["button-row"]].join(" ")}>
          {creating ? (
            <button
              className={[controls["button"], controls["button--primary"]].join(" ")}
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
                className={[controls["button"], controls["button--ghost"]].join(" ")}
                id="saveProfileSystemPromptButton"
                type="button"
                disabled={!selected}
                onClick={() => onAction("saveProfileSystemPromptButton")}
              >
                {"Сохранить профиль"}
              </button>
              <button
                className={[controls["button"], controls["button--ghost"]].join(" ")}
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
          className={[fields["field"]].join(" ")}
          id="profileNameField"
          hidden={!expanded["profileNameField"]}
        >
          <span className={[fields["field__label"]].join(" ")}>{"Название нового профиля"}</span>
          <input
            id="profileNameInput"
            className={[fields["field__control"]].join(" ")}
            type="text"
            placeholder="Например: Основной"
            value={String(values["profileNameInput"] ?? "")}
            onChange={(event) => onChange("profileNameInput", event.target.value)}
          />
        </label>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"Описание профиля"}</span>
          <input
            id="profileDescriptionInput"
            className={[fields["field__control"]].join(" ")}
            type="text"
            placeholder="Необязательно"
            value={String(values["profileDescriptionInput"] ?? "")}
            onChange={(event) => onChange("profileDescriptionInput", event.target.value)}
          />
        </label>
        <label className={[fields["field"]].join(" ")}>
          <span className={[fields["field__label"]].join(" ")}>{"Системный промпт профиля"}</span>
          <textarea
            id="profileSystemPromptInput"
            className={[fields["field__control"], fields["field__control--textarea"]].join(" ")}
            rows={5}
            placeholder="Необязательно. Например: отвечай как {придуйма роль/должность/что-то еще}, и/или опирайся на RAG и не выдумывай факты."
            value={String(values["profileSystemPromptInput"] ?? "")}
            onChange={(event) => onChange("profileSystemPromptInput", event.target.value)}
          ></textarea>
        </label>
        <p className={[typography["inline-status"]].join(" ")} id="profileStatus">
          {text["profileStatus"] ?? <></>}
        </p>
      </section>
    </>
  );
}
