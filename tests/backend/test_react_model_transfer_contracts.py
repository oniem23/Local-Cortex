"""React transfer contracts using synthetic bytes and isolated temporary staging."""

import tempfile
import unittest
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.apps.model_transfer import router as transfer
from backend.apps.model_transfer.manifest import BundleValidationError


class ReactModelTransferContracts(unittest.TestCase):
    def setUp(self):
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        self.staging = Path(self.stack.enter_context(tempfile.TemporaryDirectory()))
        self.exports = self.stack.enter_context(patch.object(transfer, "export_service", Mock()))
        self.stack.enter_context(
            patch.object(transfer, "upload_storage_dir", return_value=self.staging)
        )
        app = FastAPI()
        app.include_router(transfer.router)
        self.client = self.stack.enter_context(TestClient(app))

    def test_preview_retains_model_identity_and_export_poll_cancel_download_contract(self):
        model = {
            "id": "synthetic-entry",
            "model_id": "synthetic:model",
            "family": "ollama",
            "size": 15,
            "selectable": True,
        }
        with patch.object(transfer, "export_inventory", return_value={"models": [model]}):
            self.assertEqual(
                self.client.get("/model-transfer/export-preview").json()["models"][0], model
            )
        self.exports.start_export.return_value = {"task_id": "synthetic-task", "status": "running"}
        accepted = self.client.post("/model-transfer/exports", json={"models": [model["id"]]})
        self.assertEqual(accepted.json()["task_id"], "synthetic-task")
        self.exports.start_export.assert_called_once_with([model["id"]])
        self.exports.get_task.return_value = {"task_id": "synthetic-task", "status": "running"}
        self.assertEqual(
            self.client.get("/model-transfer/tasks/synthetic-task").json()["status"], "running"
        )
        self.exports.cancel.return_value = {"task_id": "synthetic-task", "status": "running"}
        self.assertEqual(
            self.client.post("/model-transfer/tasks/synthetic-task/cancel").status_code, 200
        )
        self.exports.cancel.assert_called_once_with("synthetic-task")
        self.exports.archive_path.return_value = None
        self.assertEqual(
            self.client.get("/model-transfer/exports/synthetic-task/download").status_code, 409
        )
        archive = self.staging / "synthetic.localcortex-models"
        archive.write_bytes(b"synthetic downloadable bundle")
        self.exports.archive_path.return_value = (archive, archive.name)
        downloaded = self.client.get("/model-transfer/exports/synthetic-task/download")
        self.assertEqual(downloaded.content, b"synthetic downloadable bundle")

    def test_inspection_stages_synthetic_upload_and_cancel_discards_exact_id(self):
        with (
            patch.object(transfer, "inspect_archive", return_value={"models": [], "total_size": 8}),
            patch.object(transfer, "register_upload", return_value="synthetic-upload") as register,
        ):
            result = self.client.post(
                "/model-transfer/import-inspect",
                files={"bundle": ("synthetic.localcortex-models", b"synthetic bytes")},
            )
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["upload_id"], "synthetic-upload")
        self.assertEqual(register.call_args.args[0].read_bytes(), b"synthetic bytes")
        with patch.object(transfer, "discard_upload", return_value=True) as discard:
            self.assertEqual(
                self.client.delete("/model-transfer/uploads/synthetic-upload").status_code, 200
            )
            discard.assert_called_once_with("synthetic-upload")

    def test_invalid_upload_removes_temporary_bytes_and_conflicting_import_is_409(self):
        with patch.object(
            transfer,
            "inspect_archive",
            side_effect=BundleValidationError("bundle_invalid", "Synthetic invalid bundle"),
        ):
            result = self.client.post(
                "/model-transfer/import-inspect",
                files={"bundle": ("synthetic.localcortex-models", b"synthetic invalid bytes")},
            )
        self.assertEqual(result.status_code, 422)
        self.assertEqual(list(self.staging.iterdir()), [])
        with patch.object(
            transfer,
            "apply_import",
            side_effect=BundleValidationError("target_conflict", "Synthetic conflict"),
        ):
            result = self.client.post(
                "/model-transfer/imports", json={"upload_id": "synthetic-upload"}
            )
        self.assertEqual(result.status_code, 409)


if __name__ == "__main__":
    unittest.main()
