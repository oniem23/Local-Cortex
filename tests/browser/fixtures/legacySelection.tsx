import { createRoot } from "react-dom/client";
import settings from "../../../frontend/partials/settings-llm.html?raw";
import exports from "../../../frontend/partials/model-export-dialog.html?raw";
import "../../../react/src/styles/tokens.css";
import "../../../react/src/styles/base.css";
import styles from "./controls.module.css";
const theme = localStorage.getItem("localcortex_simple_theme") === "light" ? "light" : "dark";
// Trusted repository fragments and real legacy CSS only; no legacy worker/bootstrap.
const document = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><link rel="stylesheet" href="/frontend/css/style.css"></head><body data-legacy-ui class="theme-${theme}">${settings}${exports}</body></html>`;
createRoot(window.document.getElementById("root")!).render(
  <main className={styles.root}>
    <iframe title="Legacy selection" srcDoc={document} width="100%" height="750" />
  </main>,
);
