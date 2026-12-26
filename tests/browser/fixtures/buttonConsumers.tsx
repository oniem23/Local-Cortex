import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, FilePicker, WindowShell } from "../../../react/src/components";
import "../../../react/src/styles/tokens.css";
import "../../../react/src/styles/base.css";
import styles from "./controls.module.css";
function ButtonConsumers() {
  const [submits, setSubmits] = useState(0),
    [saving, setSaving] = useState(false),
    [files, setFiles] = useState(0),
    [open, setOpen] = useState(false),
    [closed, setClosed] = useState(0),
    [minimized, setMinimized] = useState(0);
  const locked = useRef(false),
    button = useRef<HTMLButtonElement>(null);
  return (
    <main className={styles.root}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (locked.current) return;
          locked.current = true;
          setSaving(true);
          setSubmits((n) => n + 1);
        }}
      >
        <FilePicker
          buttonLabel="Pick synthetic files"
          accept=".txt"
          multiple
          disabled={saving}
          onChange={() => setFiles((n) => n + 1)}
        />
        <Button type="submit" ref={button} disabled={saving} aria-busy={saving}>
          Save fixture
        </Button>
        <Button onClick={() => button.current?.focus()}>Focus save ref</Button>
        <Button onClick={() => setOpen(true)}>Open fixture window</Button>
        <WindowShell
          open={open}
          title="Synthetic consumer window"
          titleId="synthetic-consumer-title"
          fullscreen
          app
          onClose={() => {
            setOpen(false);
            setClosed((n) => n + 1);
          }}
          onMinimize={() => {
            setOpen(false);
            setMinimized((n) => n + 1);
          }}
        >
          <p>Synthetic window content</p>
        </WindowShell>
      </form>
      <Button
        onClick={() => {
          locked.current = false;
          setSaving(false);
        }}
      >
        Complete fixture operation
      </Button>
      <output aria-label="Submit count">{submits}</output>
      <output aria-label="Selection count">{files}</output>
      <output aria-label="Close count">{closed}</output>
      <output aria-label="Minimize count">{minimized}</output>
      <Button variant="ghost" size="regular">
        Regular size
      </Button>
      <Button variant="danger" size="compact">
        Compact size
      </Button>
      <Button variant="primary" size="icon" aria-label="Icon size">
        +
      </Button>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ButtonConsumers />
  </StrictMode>,
);
