"""Synthetic release archives: no project runtime or user files are packaged."""

import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from scripts import package_release as release


class ReactReleaseContracts(unittest.TestCase):
    def package(self, root, source_path="react/index.html", dirty=False):
        def output(command, **kwargs):
            if command[1] == "status":
                return " M synthetic.txt" if dirty else ""
            return "synthetic-commit"

        def run(command, **kwargs):
            if command[:2] == ["git", "archive"]:
                target = next(item[9:] for item in command if item.startswith("--output="))
                with ZipFile(target, "w") as archive:
                    archive.writestr(f"Local-Cortex-test/{source_path}", "Synthetic source")

        with (
            patch.object(release, "ROOT", root),
            patch.object(release.shutil, "which", return_value="npm"),
            patch.object(release.subprocess, "check_output", side_effect=output),
            patch.object(release.subprocess, "run", side_effect=run) as runner,
        ):
            result = release.package_release("test", root / "out")
            return result, runner.call_args_list

    def root(self, path):
        root = Path(path)
        dist = root / "react/dist"
        (dist / "assets").mkdir(parents=True)
        (dist / "index.html").write_text('<script src="/ui/react/assets/app.js"></script>')
        (dist / "assets/app.js").write_text("Synthetic generated React")
        (dist / "favicon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
        return root

    def test_release_includes_compiled_assets_favicon_metadata_and_checksum(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = self.root(temporary)
            result, calls = self.package(root)
            with ZipFile(result) as archive:
                prefix = "Local-Cortex-test/react/dist/"
                self.assertIn(prefix + "assets/app.js", archive.namelist())
                self.assertIn(prefix + "favicon.svg", archive.namelist())
                info = json.loads(archive.read(prefix + "build-info.json"))
                self.assertEqual(info, {"version": "test", "commit": "synthetic-commit"})
                self.assertFalse(any("/frontend/" in name for name in archive.namelist()))
            digest = hashlib.sha256(result.read_bytes()).hexdigest()
            self.assertTrue(result.with_suffix(".zip.sha256").read_text().startswith(digest))
            self.assertEqual(calls[0].args[0], ["npm", "ci"])
            self.assertEqual(calls[1].args[0], ["npm", "run", "react:build"])

    def test_legacy_sources_cannot_enter_release(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaisesRegex(RuntimeError, "Legacy frontend"):
                self.package(self.root(temporary), "frontend/index.html")

    def test_dirty_checkout_cannot_be_packaged(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaisesRegex(RuntimeError, "clean checkout"):
                self.package(self.root(temporary), dirty=True)

    def test_tracked_generated_assets_are_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaisesRegex(RuntimeError, "must not be tracked"):
                self.package(self.root(temporary), "react/dist/index.html")

    def test_missing_build_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaisesRegex(RuntimeError, "did not produce"):
                self.package(Path(temporary))
