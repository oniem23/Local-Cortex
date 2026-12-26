"""Download route contracts with synthetic service results; no real workers/files."""

import unittest
from contextlib import ExitStack
from unittest.mock import patch
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from backend.apps.models import routes as models, downloads
from backend.apps.asr import models_routes as asr
from backend.apps.tts import router as tts


class ModelInventoryContracts(unittest.TestCase):
    def setUp(self):
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        app = FastAPI()
        for router in (models.router, asr.router, tts.router):
            app.include_router(router)
        self.client = self.stack.enter_context(TestClient(app))

    def mock(self, module, name, **kwargs):
        return self.stack.enter_context(patch.object(module, name, **kwargs))

    def test_ollama_start_progress_cancel_and_namespaced_delete(self):
        pending = {"task_id": "synthetic-pull", "model": "synthetic-model:1b", "state": "pending"}
        start = self.mock(downloads, "start_model_pull", return_value=pending)
        result = self.client.post("/models/pull", json={"model": pending["model"]})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["task_id"], pending["task_id"])
        start.assert_called_once_with(pending["model"])
        self.mock(
            downloads, "pull_status", return_value={**pending, "state": "running", "percent": 50}
        )
        self.assertEqual(self.client.get("/models/pull/synthetic-pull").json()["percent"], 50)
        cancel = self.mock(
            downloads, "cancel_model_pull", return_value={**pending, "state": "canceled"}
        )
        self.assertEqual(
            self.client.post("/models/pull/synthetic-pull/cancel").json()["state"], "canceled"
        )
        cancel.assert_called_once_with("synthetic-pull")
        delete = self.mock(
            models.model_service, "delete_model", return_value={"deleted": "synthetic/org-model:1b"}
        )
        self.assertEqual(self.client.delete("/models/synthetic%2Forg-model%3A1b").status_code, 200)
        delete.assert_called_once_with("synthetic/org-model:1b")

    def test_whisper_prepare_update_progress_delete_and_no_cancel_route(self):
        task = {"task_id": "synthetic-prepare", "model": "small", "state": "pending"}
        start = self.mock(asr.whisper_downloads, "start_prepare_task", return_value=task)
        self.assertEqual(
            self.client.post(
                "/whisper/models/prepare", json={"model": "small", "force": True}
            ).status_code,
            200,
        )
        start.assert_called_once_with("small", force=True)
        self.mock(
            asr.whisper_downloads,
            "get_prepare_task",
            return_value={**task, "state": "running", "percent": 75},
        )
        self.assertEqual(
            self.client.get("/whisper/models/prepare/synthetic-prepare").json()["percent"], 75
        )
        delete = self.mock(
            asr.whisper_downloads, "delete_local_model", return_value={"deleted": "small"}
        )
        self.assertEqual(self.client.delete("/whisper/models/small").status_code, 200)
        delete.assert_called_once_with("small")
        self.assertEqual(
            self.client.post("/whisper/models/prepare/synthetic-prepare/cancel").status_code, 404
        )

    def test_piper_catalog_key_and_voice_id_have_distinct_contracts(self):
        self.mock(
            tts.tts_service,
            "list_voices",
            return_value=[{"id": "synthetic-voice", "available": True}],
        )
        self.mock(
            tts.tts_service,
            "list_voice_catalog",
            return_value=[
                {
                    "key": "synthetic-catalog-key",
                    "installed": True,
                    "installed_voice_ids": ["synthetic-voice"],
                }
            ],
        )
        self.assertEqual(self.client.get("/tts/voices").json()["items"][0]["id"], "synthetic-voice")
        self.assertEqual(
            self.client.get("/tts/voice-library").json()["items"][0]["installed_voice_ids"],
            ["synthetic-voice"],
        )
        start = self.mock(
            tts.tts_service,
            "start_voice_download",
            return_value={
                "id": "synthetic-voice-task",
                "state": "queued",
                "voice_key": "synthetic-catalog-key",
            },
        )
        self.assertEqual(
            self.client.post(
                "/tts/voice-library/download",
                json={"voice_key": "synthetic-catalog-key", "force": True},
            ).status_code,
            202,
        )
        start.assert_called_once_with("synthetic-catalog-key", force=True)
        delete = self.mock(tts.tts_service, "delete_voice", return_value={"ok": True})
        self.assertEqual(
            self.client.delete("/tts/voice-library/synthetic-catalog-key").status_code, 200
        )
        delete.assert_called_once_with("synthetic-catalog-key")
        self.assertEqual(
            self.client.post("/tts/voice-library/download/synthetic-voice-task/cancel").status_code,
            404,
        )

    def test_download_conflict_is_a_visible_api_error(self):
        self.mock(
            asr.whisper_downloads,
            "start_prepare_task",
            side_effect=HTTPException(409, "synthetic_busy"),
        )
        response = self.client.post("/whisper/models/prepare", json={"model": "small"})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["detail"], "synthetic_busy")
