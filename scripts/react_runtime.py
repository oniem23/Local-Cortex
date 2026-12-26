"""React freshness checks and supervised Vite/backend development processes."""

from __future__ import annotations
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import time

SOURCE_ROOTS = (
    "react/src",
    "react/public",
    "react/index.html",
    "react/vite.config.ts",
    "react/sourceFingerprint.mjs",
    "react/tsconfig.json",
    "package.json",
    "package-lock.json",
)


def source_fingerprint(root: Path) -> dict[str, str]:
    files = {}
    for entry in SOURCE_ROOTS:
        path = root / entry
        for item in sorted(path.rglob("*")) if path.is_dir() else [path]:
            if item.is_file():
                files[item.relative_to(root).as_posix()] = hashlib.sha256(
                    item.read_bytes()
                ).hexdigest()
    return files


def ui_is_fresh(root: Path) -> bool:
    try:
        recorded = json.loads((root / "react/dist/source-files.json").read_text())
        return (root / "react/dist/index.html").is_file() and recorded == source_fingerprint(root)
    except (OSError, ValueError):
        return False


def prepare_ui(root: Path) -> None:
    if not (root / "react/src").is_dir() and (root / "react/dist/index.html").is_file():
        print("[i] Using prebuilt React distribution (no frontend sources).", flush=True)
        return
    if ui_is_fresh(root):
        print("[i] React build matches current sources.", flush=True)
        return
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError(
            "React build is missing or stale. Install Node.js/npm and run npm ci, then npm run react:build."
        )
    print("[*] Building React from current sources ...", flush=True)
    subprocess.run([npm, "run", "react:build"], cwd=root, check=True)
    if not ui_is_fresh(root):
        raise RuntimeError("React sources changed during build. Run again to obtain a fresh build.")


def run_development(
    root: Path, backend: list[str], env: dict[str, str], host: str, port: int
) -> None:
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError("React development requires Node.js/npm and npm ci.")
    processes = []
    try:
        processes.append(subprocess.Popen(backend, cwd=root, env=env))
        processes.append(
            subprocess.Popen(
                [
                    npm,
                    "run",
                    "react:dev",
                    "--",
                    "--host",
                    host,
                    "--port",
                    str(port),
                    "--strictPort",
                ],
                cwd=root,
                env=env,
            )
        )
        while all(child.poll() is None for child in processes):
            time.sleep(0.2)
        failed = next(child for child in processes if child.poll() is not None)
        raise RuntimeError(
            f"Development service stopped (exit {failed.returncode}); stopping the other service."
        )
    except KeyboardInterrupt:
        pass
    finally:
        for child in processes:
            if child.poll() is None:
                child.terminate()
        for child in processes:
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
