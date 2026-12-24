import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, SidebarPanel, WindowShell } from "../../../react/src/components";
import "../../../react/src/styles/tokens.css";
import "../../../react/src/styles/base.css";
import styles from "./shells.module.css";

function Fixture() {
  const [toolClosed, setToolClosed] = useState(false);
  const [mainClosed, setMainClosed] = useState(false);
  const [window, setWindow] = useState<"modal" | "app" | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [closes, setCloses] = useState(0);
  const [minimizes, setMinimizes] = useState(0);
  const close = () => {
    setCloses((n) => n + 1);
    setWindow(null);
  };
  return (
    <main className={styles.root} data-sidebar-closed={mainClosed}>
      <SidebarPanel
        id="fixture-tool"
        title="Tool history"
        collapsed={toolClosed}
        onToggle={() => setToolClosed((v) => !v)}
        className={styles.tool}
        search={<input aria-label="Search history" />}
        actions={<Button>Refresh history</Button>}
      >
        <Button>History entry</Button>
      </SidebarPanel>
      <SidebarPanel
        id="fixture-main"
        title="Main navigation"
        variant="main"
        collapsed={mainClosed}
        onToggle={() => setMainClosed((v) => !v)}
      >
        <div className={styles.mainContent}>Consumer owns main content visibility</div>
      </SidebarPanel>
      <Button
        onClick={() => {
          setFullscreen(false);
          setWindow("modal");
        }}
      >
        Open modal
      </Button>
      <Button
        onClick={() => {
          setFullscreen(false);
          setWindow("app");
        }}
      >
        Open app
      </Button>
      <Button
        onClick={() => {
          setFullscreen(true);
          setWindow("modal");
        }}
      >
        Fullscreen modal
      </Button>
      <Button
        onClick={() => {
          setFullscreen(true);
          setWindow("app");
        }}
      >
        Fullscreen app
      </Button>
      <output aria-label="Close calls">{closes}</output>
      <output aria-label="Minimize calls">{minimizes}</output>
      <WindowShell
        title="Fixture modal"
        titleId="fixture-modal-title"
        backdropId="fixture-modal-backdrop"
        open={window === "modal"}
        fullscreen={fullscreen}
        onClose={close}
      >
        <div className={styles.content}>
          <input aria-label="Modal draft" defaultValue="Synthetic modal" />
        </div>
      </WindowShell>
      <WindowShell
        title="Fixture app"
        titleId="fixture-app-title"
        backdropId="fixture-app-backdrop"
        app
        open={window === "app"}
        fullscreen={fullscreen}
        onClose={close}
        onMinimize={() => {
          setMinimizes((n) => n + 1);
          setWindow(null);
        }}
      >
        <div className={styles.content}>
          <input aria-label="App draft" defaultValue="Synthetic app" />
        </div>
      </WindowShell>
      <div data-unscoped className="panel-sidebar modal-backdrop fullscreen tool-window">
        Unscoped sentinel
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Fixture />);
