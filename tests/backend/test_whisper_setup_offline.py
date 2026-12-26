"""The existing checkout must be buildable without contacting GitHub."""

import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class WhisperSetupOfflineTests(unittest.TestCase):
    def test_existing_source_skips_git_unless_update_explicit(self):
        script = Path(__file__).resolve().parents[2] / "setup/internal/setup_whisper_cpp_macos.sh"
        with tempfile.TemporaryDirectory(prefix="synthetic-whisper-") as tmp:
            root = Path(tmp)
            (root / "source/.git").mkdir(parents=True)
            (root / "commands").mkdir()
            for name, code in [("git", 42), ("cmake", 37)]:
                path = root / "commands" / name
                path.write_text(f"#!/bin/sh\nexit {code}\n")
                path.chmod(0o755)
            env = {
                **os.environ,
                "PATH": str(root / "commands") + os.pathsep + os.environ["PATH"],
                "WHISPER_CPP_DIR": str(root),
                "WHISPER_CPP_SOURCE_DIR": str(root / "source"),
                "WHISPER_CPP_ENABLE_COREML": "0",
                "WHISPER_CPP_UPDATE_SOURCE": "0",
            }
            result = subprocess.run(
                ["bash", str(script), "tiny"], env=env, capture_output=True, text=True
            )
            self.assertEqual(result.returncode, 37)  # Reached cmake without calling git.
            self.assertIn("Building existing", result.stdout)
            env["WHISPER_CPP_UPDATE_SOURCE"] = "1"
            result = subprocess.run(
                ["bash", str(script), "tiny"], env=env, capture_output=True, text=True
            )
            self.assertEqual(result.returncode, 42)  # Explicit update still fails closed.
