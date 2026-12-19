import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "../../frontend/css/style.css";
import "./styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("React root element is missing");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
