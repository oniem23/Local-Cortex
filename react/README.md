# React frontend

React and TypeScript replace the imperative page controllers. `src/main.tsx` mounts `App.tsx`, which composes components using typed props and callbacks. Local UI state stays in React; Redux is not required by the current component boundaries.

From the repository root:

```sh
npm ci
npm run dev
# Compiled UI:
npm run react:build
```

Open the URL printed by Vite (under `/ui/react/`). The development server proxies API requests to `http://127.0.0.1:8000`. `npm run dev` starts the Python backend too; `npm run react:dev` is the Vite-only variant. Set `LOCALCORTEX_API_URL` before starting Vite to use a different backend address.

Production output is written to `react/dist/` and ignored by Git. After `npm run react:build`, the Python server serves this build at `/ui/index.html`. Existing `/ui/gui_html.html` links remain compatible. `/ui/legacy.html` redirects to React; the legacy frontend has been removed. A source checkout without a matching build returns HTTP 503 with startup instructions. End users do not need Node.js or a Vite server to use a production build.

## Structure

- `components/`: shared page components, including the sidebar.
- `features/chat/`: controlled composer, message rendering, attachments, task SSE/polling and session state.
- `features/settings/`: profile, model, Vision, ASR, TTS, analytics, plugin/MCP and system settings.
- `features/model-library/`: model catalog and download controls.
- `features/tools/`: RAG, OCR, ASR, TTS, voice recording and dialogs.
- `shared/`: API, storage and data types.

React globally loads only `src/styles/tokens.css` and `base.css`; screen and
component styles use CSS Modules. The complete local runtime import graph stays
inside `react/src/`, enforced by `react_entry_boundaries.test.mjs`. Typed catalog,
Ollama input parsing and diagnostic helpers live in `shared/`. Chat and RAG render
typed Markdown blocks through `RichText.tsx` with React escaping and explicit
code-copy callbacks. The old helper copies and independent fallback have been removed.
The shared favicon is bundled by Vite.

The backend aliases `/ui/react`, `/ui/react/` and `/ui/react/index.html` redirect to
`/ui/index.html` so direct HTML requests cannot skip its freshness check. Hashed
assets stay under `/ui/react/assets/`. The Vite URL on the development port is
unchanged. Old legacy HTML URLs redirect to the guarded React document. Favicon and all runtime assets are React-owned; there is no frontend/ directory or legacy static mount.

The structural migration is tracked in `docs/memory/react-structure-audit.md`. Confirmed browser/API scenarios and remaining runtime gaps are recorded in `docs/memory/react-migration.md`; structural completion does not prove complete engine parity. In particular, reconnect/cancel races, long running media tasks, mobile tool windows, model downloads, imports/exports and privileged MCP actions require validation before the React build replaces the released frontend.

## Release distribution

Publishing a GitHub Release runs `.github/workflows/release.yml`. It installs locked npm dependencies, builds React, and attaches `Local-Cortex-<tag>.zip` plus a SHA-256 checksum. The archive contains the committed application source and `react/dist/`; runtime files are not copied from the build machine. Users unpack this application asset and use the normal platform setup and launcher without Node.js.

GitHub's automatic **Source code (zip/tar.gz)** links contain only committed source and do not include ignored build output. Download the named **Local-Cortex-<tag>.zip** release asset for the prebuilt UI. Maintainers can run `python scripts/package_release.py --version <tag>` from a clean checkout of the release commit to produce the same archive locally. The script packages `HEAD`, so uncommitted changes are excluded. This workflow does not create or publish a release itself.

## Root launcher (2026-12-17)

Use `npm ci` once, then `npm run dev` from the repository root to start the
backend and Vite together. Open the Vite `/ui/react/` URL for HMR. The launcher
passes the actual backend port to Vite and supervises both processes.
`--ui-port` selects the strict Vite port; `--no-browser` suppresses opening it.

For the compiled UI use `python3 run_localcortex.py --no-reload` (or `npm start`).
The launcher validates source-content hashes and rebuilds when needed; build
failure stops startup. A matching release build runs without npm. Direct backend
requests reject stale/missing builds in source checkouts with HTTP 503; explicit
old `/ui/legacy.html` bookmarks redirect to React. React HTML is not cached. Source fingerprints
cover React source/public/config and shared frontend JS/CSS/assets plus package
manifests. Use `npm run react:build` to create the fingerprint alongside assets.

## Browser integration checks

Run `npm run test:react:browser` after `npm ci` with installed Chrome. See
[testing instructions](../docs/TESTING.md#react-browser-integration-a09) for managed
Chromium or a custom executable. The tracked suite mounts actual library controls
and the application with synthetic HTTP, alongside the bounded React unit tests.
It does not start model engines or access user data.
