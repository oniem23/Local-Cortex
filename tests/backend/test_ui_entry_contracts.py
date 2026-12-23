"""Synthetic HTTP contracts for React and explicit legacy UI entry points."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urljoin

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.testclient import TestClient

from backend.api import ui
from scripts.react_runtime import source_fingerprint


class UiEntryContractTests(unittest.TestCase):
    ENTRIES = (
        "/ui/",
        "/ui/index.html",
        "/ui/gui_html.html",
        "/ui/react",
        "/ui/react/",
        "/ui/react/index.html",
    )
    REACT_HTML = (
        '<!doctype html><div id="root">Synthetic React</div>'
        '<script type="module" src="/ui/react/assets/app.js"></script>'
        '<link rel="stylesheet" href="/ui/react/assets/app.css">'
    )

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.frontend = self.root / "frontend"
        self.write(
            "frontend/index.html",
            '<!doctype html><!-- include: partials/main.html -->'
            '<script type="module" src="js/app.js"></script>'
            '<link rel="stylesheet" href="css/style.css">',
        )
        self.write("frontend/partials/main.html", "<main>Synthetic legacy</main>")
        self.write("frontend/js/app.js", "export const legacy = true;")
        self.write("frontend/css/style.css", "main { display: block; }")
        # A conflicting legacy tree proves the more specific mount wins.
        self.write("frontend/react/assets/app.js", "wrong mount")
        app = FastAPI()
        app.include_router(ui.router)
        app.mount(
            "/ui/react",
            StaticFiles(directory=self.root / "react/dist", check_dir=False),
            name="react",
        )
        app.mount("/ui", StaticFiles(directory=self.frontend, html=True), name="ui")
        ui_directory = patch.object(ui.config, "UI_DIR", self.frontend)
        ui_directory.start()
        self.addCleanup(ui_directory.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def write(self, name, content):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")

    def build(self, *, source=True):
        if source:
            self.write("react/src/main.tsx", "export const synthetic = true;")
        self.write("react/dist/index.html", self.REACT_HTML)
        self.write("react/dist/assets/app.js", "export const react = true;")
        self.write("react/dist/assets/app.css", "#root { display: block; }")
        self.write("react/dist/source-files.json", json.dumps(source_fingerprint(self.root)))

    def assert_document(self, path, *, status=200, contains, no_store=False):
        response = self.client.get(path)
        head = self.client.head(path)
        self.assertEqual(response.status_code, status)
        self.assertEqual(head.status_code, status)
        self.assertIn(contains, response.text)
        self.assertEqual(head.content, b"")
        self.assertEqual(head.headers["content-length"], response.headers["content-length"])
        self.assertEqual(head.headers["content-type"], response.headers["content-type"])
        self.assertEqual(head.headers.get("cache-control"), response.headers.get("cache-control"))
        if no_store:
            self.assertEqual(response.headers["cache-control"], "no-store")
        return response

    def assert_legacy(self, path):
        response = self.assert_document(path, contains="<main>Synthetic legacy</main>")
        self.assertNotIn("<!-- include:", response.text)
        self.assertNotIn('id="root"', response.text)
        for relative, expected in (
            ("js/app.js", "export const legacy = true;"),
            ("css/style.css", "main { display: block; }"),
        ):
            self.assertIn(f'="{relative}"', response.text)
            asset = self.client.get(urljoin(str(response.url), relative))
            self.assertEqual(asset.status_code, 200)
            self.assertEqual(asset.text, expected)

    def test_slashless_entry_redirects_get_and_head_to_canonical_document(self):
        for entry in ("/ui", "/ui/react", "/ui/react/", "/ui/react/index.html"):
            for method in (self.client.get, self.client.head):
                with self.subTest(entry=entry, method=method.__name__):
                    redirect = method(entry, follow_redirects=False)
                    self.assertEqual(redirect.status_code, 307)
                    self.assertEqual(redirect.headers["location"], "/ui/index.html")
                    self.assertEqual(redirect.content, b"")
        self.assert_legacy("/ui")

    def test_fresh_source_build_serves_react_at_every_compatibility_entry(self):
        self.build()
        for entry in self.ENTRIES:
            with self.subTest(entry=entry):
                response = self.assert_document(entry, contains="Synthetic React", no_store=True)
                self.assertNotIn("Synthetic legacy", response.text)
        for name, expected in (
            ("app.js", "export const react = true;"),
            ("app.css", "#root { display: block; }"),
        ):
            asset = self.client.get(f"/ui/react/assets/{name}")
            self.assertEqual(asset.status_code, 200)
            self.assertEqual(asset.text, expected)
        self.assert_legacy("/ui/legacy.html")

    def test_missing_source_build_returns_actionable_503_without_legacy_fallback(self):
        self.write("react/src/main.tsx", "export const synthetic = true;")
        for entry in self.ENTRIES:
            with self.subTest(entry=entry):
                response = self.assert_document(
                    entry, status=503, contains="React build is missing or outdated", no_store=True
                )
                self.assertIn("npm run dev", response.text)
                self.assertIn("python3 run_localcortex.py", response.text)
                self.assertNotIn("Synthetic legacy", response.text)
        self.assert_legacy("/ui/legacy.html")

    def test_stale_source_build_never_silently_serves_react_or_legacy(self):
        self.build()
        self.write("react/src/main.tsx", "export const synthetic = false;")
        for entry in self.ENTRIES:
            with self.subTest(entry=entry):
                response = self.assert_document(
                    entry, status=503, contains="React build is missing or outdated", no_store=True
                )
                self.assertNotIn("Synthetic React", response.text)
                self.assertNotIn("Synthetic legacy", response.text)
        self.assert_legacy("/ui/legacy.html")

    def test_legacy_install_without_react_sources_or_dist_assembles_all_entries(self):
        for entry in (*self.ENTRIES, "/ui/legacy.html"):
            with self.subTest(entry=entry):
                self.assert_legacy(entry)

    def test_legacy_gui_filename_remains_supported_without_index(self):
        (self.frontend / "index.html").rename(self.frontend / "gui_html.html")
        for entry in (*self.ENTRIES, "/ui/legacy.html"):
            with self.subTest(entry=entry):
                self.assert_legacy(entry)

    def test_dist_only_install_serves_react_without_a_source_manifest(self):
        self.build(source=False)
        (self.root / "react/dist/source-files.json").unlink()
        for entry in self.ENTRIES:
            with self.subTest(entry=entry):
                self.assert_document(entry, contains="Synthetic React", no_store=True)
        self.assert_legacy("/ui/legacy.html")
