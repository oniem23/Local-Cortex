"""Synthetic launcher freshness and process lifecycle checks."""

import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch, Mock
from scripts.react_runtime import source_fingerprint, ui_is_fresh, prepare_ui, run_development


class ReactRuntimeTests(unittest.TestCase):
    def test_content_changes_additions_and_deletions_invalidate_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "react/src").mkdir(parents=True)
            (root / "react/dist").mkdir()
            source = root / "react/src/App.tsx"
            source.write_text("synthetic A")
            (root / "react/dist/index.html").write_text('<div id="root"></div>')
            stamp = root / "react/dist/source-files.json"
            stamp.write_text(json.dumps(source_fingerprint(root)))
            self.assertTrue(ui_is_fresh(root))
            source.write_text("synthetic B")
            self.assertFalse(ui_is_fresh(root))
            stamp.write_text(json.dumps(source_fingerprint(root)))
            added = root / "react/src/New.tsx"
            added.write_text("synthetic")
            self.assertFalse(ui_is_fresh(root))
            stamp.write_text(json.dumps(source_fingerprint(root)))
            added.unlink()
            self.assertFalse(ui_is_fresh(root))

    def test_prebuilt_without_sources_needs_no_npm(self):
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch("scripts.react_runtime.shutil.which", return_value=None),
            patch("scripts.react_runtime.subprocess.run") as run,
        ):
            root = Path(tmp)
            (root / "react/dist").mkdir(parents=True)
            (root / "react/dist/index.html").write_text("<div>Synthetic prebuilt React</div>")
            prepare_ui(root)
            run.assert_not_called()

    def test_stale_build_without_npm_fails_instead_of_serving_it(self):
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch("scripts.react_runtime.shutil.which", return_value=None),
        ):
            with self.assertRaisesRegex(RuntimeError, "missing or stale"):
                prepare_ui(Path(tmp))

    def test_failure_of_one_development_service_stops_the_other(self):
        backend = Mock()
        backend.poll.return_value = None
        vite = Mock()
        vite.poll.return_value = 1
        vite.returncode = 1
        with (
            patch("scripts.react_runtime.shutil.which", return_value="npm"),
            patch("scripts.react_runtime.subprocess.Popen", side_effect=[backend, vite]),
        ):
            with self.assertRaisesRegex(RuntimeError, "exit 1"):
                run_development(Path("."), ["synthetic-backend"], {}, "127.0.0.1", 5173)
        backend.terminate.assert_called_once()
        backend.wait.assert_called_once()
        vite.terminate.assert_not_called()

    def test_development_launcher_proxies_to_actual_selected_backend_port(self):
        import argparse
        import contextlib
        import io
        import run_localcortex as launcher

        args = argparse.Namespace(
            host="127.0.0.1",
            port=8000,
            strict_port=False,
            port_file="",
            no_browser=True,
            no_reload=True,
            exec_backend=False,
            react_dev=True,
            ui_port=5173,
        )
        with contextlib.ExitStack() as stack:
            stack.enter_context(patch.object(launcher, "parse_args", return_value=args))
            stack.enter_context(
                patch.object(launcher, "ensure_venv", return_value="synthetic-python")
            )
            stack.enter_context(patch.object(launcher, "find_available_port", return_value=8001))
            for name in (
                "install_requirements",
                "verify_python_multipart",
                "ensure_ollama_running",
                "report_chat_models",
                "report_access_mode",
            ):
                stack.enter_context(patch.object(launcher, name))
            build = stack.enter_context(patch.object(launcher, "prepare_ui"))
            serve = stack.enter_context(patch.object(launcher, "run_development"))
            stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            launcher.main()
            build.assert_not_called()
            call = serve.call_args.args
            self.assertEqual(call[2]["LOCALCORTEX_API_URL"], "http://127.0.0.1:8001")
            self.assertIn("8001", call[1])
            self.assertEqual(call[-1], 5173)

    def test_ui_rejects_stale_sources_through_compatibility_aliases(self):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from backend.api import ui

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "react/src").mkdir(parents=True)
            (root / "react/dist").mkdir()
            (root / "react/src/App.tsx").write_text("synthetic")
            (root / "react/dist/index.html").write_text("<div>Synthetic React</div>")
            app = FastAPI()
            app.include_router(ui.router)
            with patch.object(ui.config, "UI_DIR", root / "react"), TestClient(app) as client:
                self.assertEqual(client.get("/ui/index.html").status_code, 503)
                self.assertEqual(client.head("/ui/index.html").content, b"")
                self.assertEqual(client.get("/ui/legacy.html").status_code, 503)
                (root / "react/dist/source-files.json").write_text(
                    json.dumps(source_fingerprint(root))
                )
                response = client.get("/ui/index.html")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers["cache-control"], "no-store")
                (root / "react/src/App.tsx").write_text("changed")
                self.assertEqual(client.get("/ui/index.html").status_code, 503)


if __name__ == "__main__":
    unittest.main()
