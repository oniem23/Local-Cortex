"""React-only document ownership and synchronized build fingerprints."""

import json
import re
import tempfile
import unittest
from pathlib import Path
from scripts.react_runtime import SOURCE_ROOTS, source_fingerprint
from backend.api import ui


class UiDocumentTests(unittest.TestCase):
    def test_no_html_fragment_assembler_remains(self):
        self.assertFalse(hasattr(ui, "render_document"))
        self.assertFalse(hasattr(ui, "legacy_document"))

    def test_python_and_javascript_track_identical_react_sources(self):
        root = Path(__file__).resolve().parents[2]
        text = (root / "react/sourceFingerprint.mjs").read_text()
        array = re.search("export const sourceRoots = (\\[[\\s\\S]*?\\]);", text).group(1)
        values = json.loads(re.sub(",\\s*\\]", "]", array))
        self.assertEqual(list(SOURCE_ROOTS), values)
        self.assertFalse(any((value.startswith("frontend/") for value in values)))
        self.assertIn("react/public", values)

    def test_public_assets_participate_in_freshness(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            asset = root / "react/public/favicon.svg"
            asset.parent.mkdir(parents=True)
            asset.write_text("Synthetic favicon A")
            before = source_fingerprint(root)
            asset.write_text("Synthetic favicon B")
            self.assertNotEqual(before, source_fingerprint(root))
