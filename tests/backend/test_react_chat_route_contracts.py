"""Synthetic React-facing route contracts, without a live database or model workers."""

import json
import tempfile
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.apps.chat import routes
from backend.apps.chat import tasks as real_tasks


class ReactChatRouteContracts(unittest.TestCase):
    def setUp(self):
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        self.task = {
            "id": "synthetic-react-task",
            "profile_id": 7,
            "session_id": "synthetic-chat",
            "state": "completed",
            "model_name": "synthetic-model",
        }
        self.tasks = self.stack.enter_context(patch.object(routes, "chat_tasks"))
        self.tasks.get_chat_task.return_value = self.task
        self.tasks.read_chat_task_deltas.return_value = (
            [{"sequence": 1, "text": "Synthetic answer"}],
            1,
        )
        self.tasks.read_chat_task_reasoning.return_value = (
            [{"sequence": 1, "text": "Synthetic reasoning"}],
            1,
        )
        self.tasks.cancel_chat_task.return_value = {**self.task, "state": "cancelled"}
        # Any unplanned storage access fails instead of reaching user data.
        self.db = self.stack.enter_context(patch.object(routes, "db", Mock(spec=[])))
        app = FastAPI()
        app.include_router(routes.router)
        self.client = self.stack.enter_context(TestClient(app))
        self.url = "/chat/tasks/synthetic-react-task"
        self.scope = {"profile_id": 7, "session_id": "synthetic-chat"}

    def test_scope_is_required_for_poll_cancel_and_events(self):
        for suffix, method in [("", "get"), ("/events", "get"), ("/cancel", "post")]:
            for params in [{}, {"profile_id": 7}, {"session_id": "synthetic-chat"}]:
                with self.subTest(suffix=suffix, params=params):
                    result = getattr(self.client, method)(self.url + suffix, params=params)
                    self.assertEqual(result.status_code, 422)
        self.tasks.cancel_chat_task.assert_not_called()

    def test_foreign_profile_or_session_cannot_poll_stream_or_cancel(self):
        for suffix, method in [("", "get"), ("/events", "get"), ("/cancel", "post")]:
            for scope in [
                dict(self.scope, profile_id=8),
                dict(self.scope, session_id="other-synthetic-chat"),
            ]:
                with self.subTest(suffix=suffix, scope=scope):
                    result = getattr(self.client, method)(self.url + suffix, params=scope)
                    self.assertEqual(result.status_code, 404)
        self.tasks.cancel_chat_task.assert_not_called()

    def test_owned_cancel_and_poll_use_the_same_task(self):
        response = self.client.get(self.url, params=self.scope)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["id"], self.task["id"])
        response = self.client.post(self.url + "/cancel", params=self.scope, json={})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["state"], "cancelled")
        self.tasks.cancel_chat_task.assert_called_once_with(self.task["id"])

    def test_reconnect_replays_sequence_identifiers_and_terminal_state(self):
        # The server intentionally starts at offset zero on every connection.
        # React filters repeated sequence ids independently for text/reasoning.
        bodies = []
        for _ in range(2):
            response = self.client.get(self.url + "/events", params=self.scope)
            self.assertEqual(response.status_code, 200)
            self.assertIn("text/event-stream", response.headers["content-type"])
            bodies.append(response.text)
        self.assertEqual(bodies[0], bodies[1])
        payloads = [
            json.loads(line[6:]) for line in bodies[0].splitlines() if line.startswith("data: ")
        ]
        self.assertEqual([item["sequence"] for item in payloads if "sequence" in item], [1, 1])
        for event in ["model_selected", "reasoning", "delta", "done"]:
            self.assertIn(f"event: {event}", bodies[0])
        self.tasks.read_chat_task_deltas.assert_called_with(self.task["id"], 0)

    def test_missing_task_recovery_only_marks_its_owned_message(self):
        self.tasks.get_chat_task.return_value = None
        db = Mock()
        db.MESSAGE_ACTIVE_STATUSES = {"generating", "streaming"}
        db.get_message_by_task_id.return_value = {
            "id": 99,
            "status": "generating",
            "session_id": "synthetic-chat",
        }
        db.get_session.return_value = {"id": "synthetic-chat", "profile_id": 7}
        db.list_chat_attachments.return_value = []
        with patch.object(routes, "db", db):
            foreign = self.client.get(self.url, params=dict(self.scope, profile_id=8))
            self.assertEqual(foreign.status_code, 404)
            db.update_message.assert_not_called()
            owned = self.client.get(self.url, params=self.scope)
            self.assertEqual(owned.status_code, 404)
        db.update_message.assert_called_once()
        self.assertEqual(db.update_message.call_args.args, (99,))
        self.assertEqual(db.update_message.call_args.kwargs["status"], "failed")
        self.assertFalse(db.update_message.call_args.kwargs["is_partial"])

    def test_actual_task_cancel_finalizes_only_synthetic_worker_and_artifacts(self):
        class SyntheticProcess:
            def __init__(self):
                self.alive = True
                self.terminated = False

            def is_alive(self):
                return self.alive

            def terminate(self):
                self.terminated = True
                self.alive = False

            def join(self, timeout=None):
                pass

        process = SyntheticProcess()
        other_process = SyntheticProcess()
        db = Mock()
        db.MESSAGE_ACTIVE_STATUSES = {"generating", "streaming"}
        with tempfile.TemporaryDirectory(prefix="react-chat-contract-") as temporary:
            files = {}
            for kind in ("delta", "reasoning", "status", "result", "error"):
                path = Path(temporary, kind + ".json")
                path.write_text("{}", encoding="utf-8")
                files[kind + "_path"] = str(path)
            task = dict(
                self.task,
                **files,
                state="streaming",
                assistant_message_id=99,
                _process=process,
            )
            foreign = dict(
                self.task,
                id="other-synthetic-task",
                profile_id=8,
                _process=other_process,
                state="streaming",
            )
            with (
                patch.object(routes, "chat_tasks", real_tasks),
                patch.object(real_tasks, "_TASKS", {task["id"]: task, foreign["id"]: foreign}),
                patch.object(real_tasks, "db", db),
            ):
                response = self.client.post(self.url + "/cancel", params=self.scope, json={})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["state"], "cancelled")
                self.assertTrue(process.terminated)
                self.assertFalse(other_process.terminated)
                self.assertEqual(foreign["state"], "streaming")
                self.assertEqual(
                    self.client.get(self.url, params=self.scope).json()["state"], "cancelled"
                )
            self.assertTrue(all(not Path(path).exists() for path in files.values()))
        db.update_message.assert_called_once()
        self.assertEqual(db.update_message.call_args.args, (99,))
        self.assertEqual(db.update_message.call_args.kwargs["status"], "cancelled")

    def test_empty_draft_contract_creates_session_only_on_first_prepare(self):
        db = Mock()
        db.get_profile.return_value = {"id": 7, "is_active": 1, "preferences": {}}
        db.create_session.return_value = {
            "id": "synthetic-new-chat",
            "model_name": "synthetic-model",
        }
        db.effective_settings.return_value = {
            "effective": {"rag_enabled": False, "summary_memory_limit": 0, "mem_turns": 0}
        }
        db.get_prompt_history.return_value = []
        db.get_session_criteria.return_value = []
        db.get_latest_transcript_for_session.return_value = None
        with (
            patch.object(routes, "db", db),
            patch.object(routes.rag_service, "protect_telegram_profile"),
            patch.object(routes.rag_service, "retrieval_strategy", return_value="synthetic"),
            patch.object(routes, "processed_transcript_context", return_value=("", [])),
        ):
            request = routes.ChatRequest(
                profile_id=7, query="Synthetic first question", model="synthetic-model"
            )
            result = routes._prepare_chat_request(request)
        self.assertEqual(result["session_id"], "synthetic-new-chat")
        db.create_session.assert_called_once()
        self.assertEqual(db.create_session.call_args.args[0], 7)
        db.get_session.assert_not_called()
        self.tasks.start_chat_task.assert_not_called()


if __name__ == "__main__":
    unittest.main()
