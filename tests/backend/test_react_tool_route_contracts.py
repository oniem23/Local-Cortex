"""Synthetic React-facing RAG/TTS API contracts without model/index/runtime data."""

import unittest
from contextlib import ExitStack
from unittest.mock import Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.apps.rag import reindex_tasks
from backend.apps.rag import routes as rag_routes
from backend.apps.tts import router as tts_routes


class ReactToolRouteContracts(unittest.TestCase):
    def setUp(self):
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        self.rag = self.stack.enter_context(patch.object(rag_routes, "service", Mock()))
        self.tts = self.stack.enter_context(patch.object(tts_routes, "tts_service", Mock()))
        self.task = {
            "task_id": "synthetic-index",
            "profile_id": 7001,
            "status": "running",
            "created_at": "2026-01-01T00:00:00Z",
            "processed_chunks": 2,
            "total_chunks": 9,
        }
        self.stack.enter_context(
            patch.object(reindex_tasks, "_TASKS", {"synthetic-index": self.task})
        )
        self.rag.status.side_effect = lambda profile_id, **kwargs: {
            "profile_id": profile_id,
            "embedding_generation": {"status": "reindex_required"},
        }
        app = FastAPI()
        app.include_router(rag_routes.router)
        app.include_router(tts_routes.router)
        self.client = self.stack.enter_context(TestClient(app))

    def test_reindex_poll_requires_owner_and_current_status_contains_resumable_task(self):
        url = "/rag/reindex/synthetic-index"
        self.assertEqual(self.client.get(url).status_code, 422)
        self.assertEqual(self.client.get(url, params={"profile_id": 7002}).status_code, 404)
        owned = self.client.get(url, params={"profile_id": 7001})
        self.assertEqual(owned.status_code, 200)
        self.assertEqual(owned.json()["processed_chunks"], 2)
        status = self.client.get("/rag/status", params={"profile_id": 7001}).json()
        self.assertEqual(
            status["embedding_generation"]["operation"]["task_id"], self.task["task_id"]
        )
        foreign = self.client.get("/rag/status", params={"profile_id": 7002}).json()
        self.assertIsNone(foreign["embedding_generation"]["operation"])

    def test_context_delete_requires_session_and_preserves_explicit_scope(self):
        self.rag.delete_context_source.return_value = {"deleted": ["transcript:91"]}
        incomplete = self.client.delete(
            "/rag/contexts", params={"profile_id": 7001, "source_id": "transcript:91"}
        )
        self.assertEqual(incomplete.status_code, 422)
        self.rag.delete_context_source.assert_not_called()
        result = self.client.delete(
            "/rag/contexts",
            params={
                "profile_id": 7001,
                "session_id": "synthetic-chat",
                "source_id": "transcript:91",
            },
        )
        self.assertEqual(result.status_code, 200)
        self.rag.delete_context_source.assert_called_once_with(
            7001, "synthetic-chat", "transcript:91"
        )

    def test_tts_accepted_result_can_be_recovered_from_global_history(self):
        record = {"id": "synthetic-speech", "status": "queued", "text": "Synthetic speech"}
        self.tts.start_generation.return_value = record
        generated = self.client.post(
            "/tts/generate",
            json={"text": "Synthetic speech", "voice_id": "synthetic-voice", "provider": "piper"},
        )
        self.assertEqual(generated.status_code, 202)
        self.assertEqual(generated.json()["id"], record["id"])
        self.tts.start_generation.assert_called_once_with(
            text="Synthetic speech", voice_id="synthetic-voice", provider="piper"
        )
        completed = {
            **record,
            "status": "completed",
            "base_output_url": "/tts/output/synthetic-speech",
        }
        self.tts.get_history_item.return_value = completed
        self.tts.list_history.return_value = [completed]
        self.assertEqual(
            self.client.get("/tts/history/synthetic-speech").json()["status"], "completed"
        )
        self.assertEqual(self.client.get("/tts/history").json()["items"][0]["id"], record["id"])

    def test_chat_and_vision_exports_require_scope_and_forward_edited_text(self):
        payload = {
            "profile_id": 7001,
            "session_id": "synthetic-chat",
            "message_id": 71,
            "title": "Synthetic context",
            "text": "Synthetic edited text",
        }
        for kind in ("chat", "vision"):
            with self.subTest(kind=kind):
                export = getattr(self.rag, f"index_{kind}_context")
                export.return_value = {"source_id": f"{kind}:71"}
                incomplete = {key: value for key, value in payload.items() if key != "session_id"}
                self.assertEqual(
                    self.client.post(f"/rag/{kind}-contexts", json=incomplete).status_code, 422
                )
                export.assert_not_called()
                result = self.client.post(f"/rag/{kind}-contexts", json=payload)
                self.assertEqual(result.status_code, 200)
                export.assert_called_once_with(**payload)


if __name__ == "__main__":
    unittest.main()
