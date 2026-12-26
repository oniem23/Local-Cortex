import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, Select } from "../../../react/src/components";
import "../../../react/src/styles/tokens.css";
import "../../../react/src/styles/base.css";
import styles from "./select.module.css";

function Fixture() {
  const [value, setValue] = useState("item-0");
  const [disabled, setDisabled] = useState(false);
  const [fieldDisabled, setFieldDisabled] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [allDisabled, setAllDisabled] = useState(false);
  const [changes, setChanges] = useState(0);
  const [submits, setSubmits] = useState(0);
  return (
    <main className={styles.root}>
      <div className={styles.actions}>
        <Button onClick={() => setDisabled((v) => !v)}>Toggle disabled</Button>
        <Button onClick={() => setFieldDisabled((v) => !v)}>Toggle fieldset</Button>
        <Button onClick={() => setRemoved(true)}>Remove active option</Button>
        <Button onClick={() => setAllDisabled(true)}>Disable options</Button>
        <Button>Outside action</Button>
      </div>
      <output aria-label="Selected value">{value}</output>
      <output aria-label="Change calls">{changes}</output>
      <output aria-label="Submit calls">{submits}</output>
      <div className={styles.host}>
        <div className={styles.scroll} data-select-scroll>
          <div className={styles.spacer} />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSubmits((n) => n + 1);
            }}
          >
            <fieldset className={styles.field} disabled={fieldDisabled}>
              <label>
                Long choice
                <Select
                  name="choice"
                  value={value}
                  disabled={disabled}
                  onChange={(event) => {
                    setValue(event.currentTarget.value);
                    setChanges((n) => n + 1);
                  }}
                >
                  {Array.from({ length: 24 }, (_, index) =>
                    index === 23 && removed ? null : (
                      <option
                        key={index}
                        value={`item-${index}`}
                        disabled={allDisabled || index === 1}
                      >
                        {`Synthetic option ${String(index).padStart(2, "0")}`}
                      </option>
                    ),
                  )}
                  <optgroup label="Unavailable group" disabled>
                    <option value="group">Unavailable grouped option</option>
                  </optgroup>
                </Select>
              </label>
            </fieldset>
            <Button>Next action</Button>
          </form>
          <div className={styles.spacer} />
        </div>
      </div>
      <div className="app-select">
        <button className="app-select__button" type="button" data-unscoped>
          Unscoped sentinel
        </button>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Fixture />
  </StrictMode>,
);
