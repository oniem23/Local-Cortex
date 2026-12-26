"""Synthetic provider counters through actual storage and analytics routes."""

from contextlib import ExitStack
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from backend.api import analytics
from backend.services import token_usage
from backend.storage import db


class ReactUsageContracts(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        folder = stack.enter_context(tempfile.TemporaryDirectory(prefix="synthetic-usage-"))
        stack.enter_context(patch.object(db, "DB_PATH", Path(folder) / "fixture.sqlite3"))
        db.init_db()
        self.alpha = db.create_profile("Synthetic Alpha")["id"]
        self.beta = db.create_profile("Synthetic Beta")["id"]
        self.session = db.create_session(self.alpha, "Synthetic chat", "synthetic-model")["id"]
        app = FastAPI()
        app.include_router(analytics.router)
        self.client = stack.enter_context(TestClient(app))

    def record(self, prompt, output, limit, tool="chat"):
        @token_usage.attributed(tool)
        def invocation(profile_id, session_id):
            token_usage.record(
                {"prompt_eval_count": prompt, "eval_count": output},
                "synthetic-model",
                context_limit=limit,
            )

        invocation(self.alpha, self.session)

    def test_accumulated_tokens_are_separate_from_last_prompt_context(self):
        self.record(100, 25, 4096)
        self.record(180, 30, 4096)
        # Other tools contribute usage but must not replace chat's context.
        self.record(900, 12, 8192, "asr")
        data = self.client.get(
            "/analytics/usage", params={"profile_id": self.alpha, "session_id": self.session}
        ).json()
        self.assertEqual(data["totals"]["input_tokens"], 1180)
        self.assertEqual(data["totals"]["output_tokens"], 67)
        self.assertEqual(data["context"]["used_tokens"], 180)
        self.assertEqual(data["context"]["limit_tokens"], 4096)
        self.assertIsNone(data["totals"]["thinking_tokens"])
        self.assertEqual(
            self.client.get(
                "/analytics/usage", params={"profile_id": self.beta, "session_id": self.session}
            ).status_code,
            404,
        )

    def test_unknown_counts_stay_unknown_instead_of_becoming_zero(self):
        self.record(None, None, None)
        data = self.client.get(
            "/analytics/usage", params={"profile_id": self.alpha, "session_id": self.session}
        ).json()
        self.assertIsNone(data["totals"]["input_tokens"])
        self.assertIsNone(data["totals"]["output_tokens"])
        self.assertIsNone(data["context"]["used_tokens"])
        self.assertIsNone(data["context"]["limit_tokens"])


if __name__ == "__main__":
    unittest.main()
