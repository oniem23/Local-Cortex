"""React-only HTTP contracts using synthetic documents and isolated paths."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.testclient import TestClient
from backend.api import ui
from scripts.react_runtime import source_fingerprint


class UiEntryContractTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.react = self.root / "react"
        self.dist = self.react / "dist"
        self.dist.mkdir(parents=True)
        (self.dist / "index.html").write_text('<!doctype html><div id="root">Synthetic React</div>')
        (self.dist / "assets").mkdir()
        (self.dist / "assets/app.js").write_text("export const synthetic=true;")
        (self.dist / "favicon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
        change = patch.object(ui.config, "UI_DIR", self.react)
        change.start()
        self.addCleanup(change.stop)
        app = FastAPI()
        app.include_router(ui.router)
        app.mount("/ui/react", StaticFiles(directory=self.dist, check_dir=False), name="react")
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def source(self):
        (self.react / "src").mkdir()
        (self.react / "src/App.tsx").write_text("Synthetic source")
        (self.dist / "source-files.json").write_text(json.dumps(source_fingerprint(self.root)))

    def test_source_free_build_works_without_legacy_or_manifest(self):
        self.assertFalse((self.root / "frontend").exists())
        for path in ["/ui/", "/ui/index.html"]:
            self.assertEqual(self.client.get(path).status_code, 200)
            self.assertIn("Synthetic React", self.client.get(path).text)

    def test_compatibility_bookmarks_redirect_to_guarded_document(self):
        for path in [
            "/ui",
            "/ui/react",
            "/ui/react/",
            "/ui/react/index.html",
            "/ui/legacy.html",
            "/ui/gui_html.html",
        ]:
            for method in ["get", "head"]:
                with self.subTest(path=path, method=method):
                    result = getattr(self.client, method)(path, follow_redirects=False)
                    self.assertEqual(result.status_code, 307)
                    self.assertEqual(result.headers["location"], "/ui/index.html")

    def test_missing_build_returns_503_instead_of_fallback(self):
        (self.dist / "index.html").unlink()
        result = self.client.get("/ui/index.html")
        self.assertEqual(result.status_code, 503)
        self.assertIn("npm run dev", result.text)

    def test_fresh_source_build_and_head(self):
        self.source()
        result = self.client.get("/ui/index.html")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers["cache-control"], "no-store")
        result = self.client.head("/ui/index.html")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.content, b"")

    def test_stale_source_build_cannot_be_reached_through_aliases(self):
        self.source()
        (self.react / "src/App.tsx").write_text("Changed synthetic source")
        for path in [
            "/ui/index.html",
            "/ui/react/index.html",
            "/ui/gui_html.html",
            "/ui/legacy.html",
        ]:
            self.assertEqual(self.client.get(path).status_code, 503)
        self.assertEqual(self.client.head("/ui/index.html").content, b"")

    def test_assets_and_favicon_are_served_without_frontend(self):
        self.assertEqual(self.client.get("/ui/react/assets/app.js").status_code, 200)
        self.assertEqual(self.client.get("/ui/react/favicon.svg").status_code, 200)
        self.assertEqual(self.client.head("/ui/react/favicon.svg").content, b"")

    def test_legacy_sources_are_not_exposed(self):
        for path in [
            "/ui/js/app.js",
            "/ui/css/style.css",
            "/ui/partials/sidebar.html",
            "/ui/index.html.bak",
        ]:
            self.assertEqual(self.client.get(path).status_code, 404)
