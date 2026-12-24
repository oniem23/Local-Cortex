import { StrictMode, useRef, useState, type ChangeEvent } from "react";
import { createRoot } from "react-dom/client";
import { Button, Checkbox, Switch, Select, Tabs, TabPanel } from "../../../react/src/components";
import "../../../react/src/styles/tokens.css";
import "../../../react/src/styles/base.css";
import styles from "./controls.module.css";

function Controls() {
  const [submitted, setSubmitted] = useState(0),
    [actions, setActions] = useState(0),
    [enabled, setEnabled] = useState(false),
    [selected, setSelected] = useState(["a"]),
    [value, setValue] = useState("a"),
    [tab, setTab] = useState("first");
  const button = useRef<HTMLButtonElement>(null);
  const [selectEvent, setSelectEvent] = useState("");
  const handleSelect = (event: ChangeEvent<HTMLSelectElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectEvent(`${event.nativeEvent.type}:${event.isDefaultPrevented()}`);
    setValue(event.currentTarget.value);
  };
  return (
    <main className={styles.root}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted((n) => n + 1);
        }}
      >
        <label>
          Required value
          <input name="required" required />
        </label>
        <Button ref={button} onClick={() => setActions((n) => n + 1)}>
          Action
        </Button>
        <Button onClick={() => button.current?.focus()}>Focus action ref</Button>
        <Button type="submit">Save form</Button>
        <Button disabled onClick={() => setActions((n) => n + 100)}>
          Disabled action
        </Button>
      </form>
      <output aria-label="Submissions">{submitted}</output>
      <output aria-label="Actions">{actions}</output>
      <output aria-label="Select event">{selectEvent}</output>
      <Checkbox
        label="Select all"
        checked={selected.length === 2}
        ref={(element) => {
          if (element) element.indeterminate = selected.length === 1;
        }}
        onChange={(event) => setSelected(event.target.checked ? ["a", "b"] : [])}
      />
      {["a", "b"].map((id) => (
        <Checkbox
          key={id}
          label={`Item ${id}`}
          checked={selected.includes(id)}
          onChange={(event) =>
            setSelected((items) =>
              event.target.checked ? [...items, id] : items.filter((item) => item !== id),
            )
          }
        />
      ))}
      <label>
        <Switch checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
        Enable preference
      </label>
      <fieldset disabled={!enabled}>
        <legend>Dependent controls</legend>
        <Checkbox label="Dependent checkbox" defaultChecked />
        <label>
          Choice
          <Select value={value} onChange={handleSelect}>
            <option value="a">Alpha</option>
            <option value="disabled" disabled>
              Disabled option
            </option>
            <option value="b">Beta</option>
          </Select>
        </label>
      </fieldset>
      <span id="linked-choice-label">Linked choice</span>
      <Select aria-labelledby="linked-choice-label" value={value} onChange={handleSelect}>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </Select>
      <Tabs
        label="Fixture sections"
        idPrefix="fixture-tab"
        value={tab}
        onChange={setTab}
        items={[
          { id: "first", label: "First", panelId: "first-panel" },
          { id: "disabled", label: "Disabled tab", disabled: true },
          { id: "last", label: "Last", panelId: "last-panel" },
        ]}
      />
      <TabPanel id="first-panel" labelledBy="fixture-tab-first" hidden={tab !== "first"}>
        <label>
          Retained draft
          <input />
        </label>
      </TabPanel>
      <TabPanel id="last-panel" labelledBy="fixture-tab-last" hidden={tab !== "last"}>
        Last content
      </TabPanel>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Controls />
  </StrictMode>,
);
