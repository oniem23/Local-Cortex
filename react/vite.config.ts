import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { sourceFingerprint } from "./sourceFingerprint.mjs";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));
let buildSources = "";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "/ui/react/",
  server: {
    proxy: Object.fromEntries(
      [
        "/health",
        "/version",
        "/runtime",
        "/database",
        "/whisper",
        "/profiles",
        "/sessions",
        "/models",
        "/model_settings",
        "/chat",
        "/rag",
        "/transcribe",
        "/transcripts",
        "/tts",
        "/ocr",
        "/asr",
        "/storage",
        "/plugins",
        "/mcp",
        "/analytics",
        "/system",
        "/shutdown",
        "/model-transfer",
      ].map((path) => [
        path,
        { target: process.env.LOCALCORTEX_API_URL || "http://127.0.0.1:8000", changeOrigin: true },
      ]),
    ),
  },
  plugins: [
    react(),
    {
      name: "localcortex-source-fingerprint",
      buildStart() {
        buildSources = JSON.stringify(sourceFingerprint(projectRoot));
      },
      generateBundle() {
        if (buildSources !== JSON.stringify(sourceFingerprint(projectRoot))) {
          this.error("React sources changed during build. Run the build again.");
        }
        this.emitFile({
          type: "asset",
          fileName: "source-files.json",
          source: buildSources,
        });
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
