import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, Tabs, TabPanel } from "../../../react/src/components";
import "../../../react/src/styles/tokens.css";
import "../../../react/src/styles/base.css";
import styles from "./tabs.module.css";
const initial = Array.from({ length: 8 }, (_, index) => ({
  id: `item-${index}`,
  label: `Synthetic section ${index}`,
  disabled: index === 1,
  panelId: `r4-panel-${index}`,
}));
function Fixture() {
  const [items, setItems] = useState(initial),
    [value, setValue] = useState("item-0"),
    [calls, setCalls] = useState(0),
    [revision, setRevision] = useState(0),
    [orientation, setOrientation] = useState<"horizontal" | "vertical">("horizontal"),
    [submits, setSubmits] = useState(0);
  return (
    <main className={styles.root}>
      <div className={styles.actions}>
        <Button onClick={() => setRevision((n) => n + 1)}>Refresh fixture</Button>
        <Button
          onClick={() =>
            setItems((list) =>
              list.map((item) => (item.id === value ? { ...item, disabled: true } : item)),
            )
          }
        >
          Disable selected
        </Button>
        <Button onClick={() => setItems((list) => list.filter((item) => item.id !== value))}>
          Remove selected
        </Button>
        <Button
          onClick={() => setItems((list) => list.map((item) => ({ ...item, disabled: true })))}
        >
          Disable all
        </Button>
        <Button
          onClick={() =>
            setOrientation((mode) => (mode === "horizontal" ? "vertical" : "horizontal"))
          }
        >
          Change orientation
        </Button>
      </div>
      <output aria-label="Selected value">{value}</output>
      <output aria-label="Change calls">{calls}</output>
      <output aria-label="Submit calls">{submits}</output>
      <div data-r4-scroll className={styles.scroll}>
        <div className={styles.spacer} />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmits((n) => n + 1);
          }}
        >
          <div className={styles.strip}>
            <Tabs
              label="Long fixture tabs"
              idPrefix="r4-tab"
              orientation={orientation}
              items={items.map((item) => ({ ...item, label: <span>{item.label}</span> }))}
              value={value}
              onChange={(next) => {
                setValue(next);
                setCalls((n) => n + 1);
              }}
            />
          </div>
          {items.map((item) => (
            <TabPanel
              key={item.id}
              id={item.panelId}
              labelledBy={`r4-tab-${item.id}`}
              hidden={value !== item.id}
              data-revision={revision}
            >
              <label>
                Draft {item.id}
                <input defaultValue="" />
              </label>
            </TabPanel>
          ))}
        </form>
        <div className={styles.spacer} />
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Fixture />
  </StrictMode>,
);
