"""React settings contracts against real profile routes and a temporary SQLite DB."""

import tempfile
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.apps.profiles import routes
from backend.core import config
from backend.storage import db


class ReactSettingsContracts(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        folder = stack.enter_context(tempfile.TemporaryDirectory(prefix="synthetic-settings-"))
        stack.enter_context(patch.object(db, "DB_PATH", Path(folder) / "fixture.sqlite3"))
        db.init_db()
        self.alpha = db.create_profile("Synthetic Alpha")["id"]
        self.beta = db.create_profile("Synthetic Beta")["id"]
        app = FastAPI()
        app.include_router(routes.router)
        self.client = stack.enter_context(TestClient(app))

    def model(self, profile, name="synthetic-model"):
        response = self.client.get(
            "/model_settings", params={"profile_id": profile, "model_name": name}
        )
        self.assertEqual(response.status_code, 200)
        return response.json()

    def preferences(self, profile):
        response = self.client.get("/profiles")
        self.assertEqual(response.status_code, 200)
        return next(item for item in response.json()["profiles"] if item["id"] == profile)[
            "preferences"
        ]

    def test_profile_save_and_partial_autosave_preserve_unrelated_settings(self):
        response = self.client.patch(
            f"/profiles/{self.alpha}",
            json={
                "description": "Synthetic description",
                "system_prompt": "Synthetic persona",
            },
        )
        self.assertEqual(response.status_code, 200)
        vision = {
            "vision_output_tokens": 1536,
            "chat_image_max_file_bytes": 8 * 1024**2,
            "chat_image_max_total_bytes": 24 * 1024**2,
            "chat_image_max_pixels": 12_000_000,
        }
        self.assertEqual(
            self.client.patch(
                f"/profiles/{self.alpha}/preferences", json={"settings": vision}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.patch(
                f"/profiles/{self.alpha}/preferences",
                json={"settings": {"streaming_enabled": False}},
            ).status_code,
            200,
        )
        saved = self.preferences(self.alpha)
        self.assertEqual(saved["chat"]["system_prompt"], "Synthetic persona")
        for key, value in vision.items():
            self.assertEqual(saved["settings"][key], value)
        self.assertFalse(saved["settings"]["streaming_enabled"])
        self.assertNotEqual(
            self.preferences(self.beta)["chat"]["system_prompt"], "Synthetic persona"
        )
        self.assertEqual(self.preferences(self.beta)["settings"]["vision_output_tokens"], 1024)

    def test_model_save_reset_is_scoped_to_profile_and_model(self):
        for profile, name, tokens in [
            (self.alpha, "synthetic-model", 2048),
            (self.alpha, "synthetic-second", 4096),
            (self.beta, "synthetic-model", 3072),
        ]:
            response = self.client.post(
                "/model_settings",
                json={
                    "profile_id": profile,
                    "model_name": name,
                    "output_tokens": tokens,
                    "temperature": 0.4,
                    "thinking_tokens": 4096,
                    "num_ctx": 32768,
                    "ollama_keep_alive": "7m",
                },
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(self.model(profile, name)["effective"]["output_tokens"], tokens)
        reset = self.client.post(
            "/model_settings/reset_to_defaults",
            json={"profile_id": self.alpha, "model_name": "synthetic-model"},
        )
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(
            self.model(self.alpha)["effective"]["output_tokens"],
            config.DEFAULT_SETTINGS["output_tokens"],
        )
        self.assertEqual(
            self.model(self.alpha, "synthetic-second")["effective"]["output_tokens"], 4096
        )
        self.assertEqual(self.model(self.beta)["effective"]["output_tokens"], 3072)

    def test_validation_errors_leave_saved_values_unchanged(self):
        before = self.preferences(self.alpha)
        invalid = self.client.patch(
            f"/profiles/{self.alpha}/preferences",
            json={
                "settings": {
                    "chat_image_max_file_bytes": 30 * 1024**2,
                    "chat_image_max_total_bytes": 20 * 1024**2,
                }
            },
        )
        self.assertEqual(invalid.status_code, 422)
        self.assertTrue(invalid.json()["detail"]["message"])
        self.assertEqual(self.preferences(self.alpha), before)
        model_before = self.model(self.alpha)
        invalid = self.client.post(
            "/model_settings",
            json={"profile_id": self.alpha, "model_name": "synthetic-model", "output_tokens": -1},
        )
        self.assertEqual(invalid.status_code, 422)
        self.assertTrue(invalid.json()["detail"]["message"])
        self.assertEqual(self.model(self.alpha), model_before)

    def test_speech_preferences_persist_with_profile_scope_and_string_speed(self):
        response = self.client.patch(
            f"/profiles/{self.alpha}/preferences",
            json={
                "asr": {
                    "studio_model": "small",
                    "prompt_preset": "en",
                    "beam_size": 7,
                    "threads": 0,
                    "analysis_prompt": "  Synthetic meeting context  ",
                },
                "tts": {"provider": "piper", "voice_id": "synthetic-voice-b", "speed": "1.5"},
            },
        )
        self.assertEqual(response.status_code, 200)
        saved = self.preferences(self.alpha)
        self.assertEqual(saved["asr"]["studio_model"], "small")
        self.assertEqual(saved["asr"]["beam_size"], 7)
        self.assertEqual(saved["asr"]["threads"], 0)
        self.assertEqual(saved["asr"]["analysis_prompt"], "Synthetic meeting context")
        self.assertEqual(saved["tts"]["voice_id"], "synthetic-voice-b")
        self.assertEqual(saved["tts"]["speed"], "1.5")
        self.assertEqual(self.preferences(self.beta)["tts"]["voice_id"], "")
        before = self.preferences(self.alpha)
        for invalid in (
            {"asr": {"beam_size": 0}},
            {"asr": {"threads": -1}},
            {"tts": {"provider": "synthetic-unsupported"}},
        ):
            result = self.client.patch(f"/profiles/{self.alpha}/preferences", json=invalid)
            self.assertEqual(result.status_code, 422)
            self.assertEqual(self.preferences(self.alpha), before)

    def test_pipeline_preferences_are_consumed_by_stage_settings_and_reset_in_scope(self):
        from backend.apps.asr.pipeline import (
            _stage_settings,
            _resolve_settings,
            _pipeline_ollama_think,
        )
        from backend.services.thinking import resolve_thinking

        stage = {
            "enabled": True,
            "model": "synthetic-stage-model",
            "temperature": 0.35,
            "max_tokens": 4321,
        }
        response = self.client.post(
            "/model_settings",
            json={
                "profile_id": self.alpha,
                "model_name": "__asr_pipeline__",
                "ollama_think": "on",
                "pipeline": {"summary": stage},
            },
        )
        self.assertEqual(response.status_code, 200)
        effective = self.model(self.alpha, "__asr_pipeline__")["effective"]
        self.assertEqual(effective["pipeline"]["summary"], stage)
        runtime = _stage_settings(effective, "summary")
        self.assertEqual(runtime, {key: value for key, value in stage.items() if key != "enabled"})
        self.assertTrue(resolve_thinking(effective["ollama_think"]))
        self.assertTrue(_pipeline_ollama_think(_resolve_settings(self.alpha)))
        self.assertFalse(_pipeline_ollama_think(_resolve_settings(self.beta)))
        other = self.model(self.beta, "__asr_pipeline__")["effective"]
        self.assertNotEqual(other["pipeline"]["summary"]["max_tokens"], 4321)
        response = self.client.post(
            "/model_settings/reset_to_defaults",
            json={
                "profile_id": self.alpha,
                "model_name": "__asr_pipeline__",
            },
        )
        self.assertEqual(response.status_code, 200)
        reset = self.model(self.alpha, "__asr_pipeline__")["effective"]
        self.assertEqual(reset["pipeline"], config.DEFAULT_PIPELINE)
        self.assertFalse(resolve_thinking(reset["ollama_think"]))


if __name__ == "__main__":
    unittest.main()
