#!/usr/bin/env python3
"""Build a source release ZIP containing the compiled React frontend."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]


def package_release(version: str, output_dir: Path) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,100}", version):
        raise ValueError("Version must contain only letters, digits, dots, underscores or hyphens.")
    dirty = subprocess.check_output(
        ["git", "status", "--porcelain", "--untracked-files=normal"], cwd=ROOT, text=True
    )
    if dirty.strip():
        raise RuntimeError("Release packaging requires a clean checkout of the release commit.")
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError("Node.js and npm are required on the release build machine.")
    subprocess.run([npm, "ci"], cwd=ROOT, check=True)
    subprocess.run([npm, "run", "react:build"], cwd=ROOT, check=True)
    dist = ROOT / "react" / "dist"
    if not (dist / "index.html").is_file():
        raise RuntimeError("React build did not produce react/dist/index.html.")
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    prefix = f"Local-Cortex-{version}"
    output_dir.mkdir(parents=True, exist_ok=True)
    archive_path = output_dir / f"{prefix}.zip"
    # git archive reads the selected commit only; ignored models, runtime data,
    # local documents, environments and credentials never enter the archive.
    with tempfile.TemporaryDirectory(prefix="localcortex-release-") as temporary:
        temporary_archive = Path(temporary) / "release.zip"
        subprocess.run(
            [
                "git",
                "archive",
                "--format=zip",
                f"--prefix={prefix}/",
                f"--output={temporary_archive}",
                "HEAD",
            ],
            cwd=ROOT,
            check=True,
        )
        with ZipFile(temporary_archive, "a", compression=ZIP_DEFLATED) as archive:
            if any(name.startswith(f"{prefix}/frontend/") for name in archive.namelist()):
                raise RuntimeError("Legacy frontend files must not be included in React releases.")
            if any(name.startswith(f"{prefix}/react/dist/") for name in archive.namelist()):
                raise RuntimeError("Generated react/dist assets must not be tracked in Git.")
            for path in sorted(dist.rglob("*")):
                if path.is_file():
                    archive.write(path, f"{prefix}/react/dist/{path.relative_to(dist).as_posix()}")
            archive.writestr(
                f"{prefix}/react/dist/build-info.json",
                json.dumps({"version": version, "commit": commit}, indent=2) + "\n",
            )
        shutil.copyfile(temporary_archive, archive_path)
    with archive_path.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    archive_path.with_suffix(".zip.sha256").write_text(
        f"{digest}  {archive_path.name}\n", encoding="utf-8"
    )
    return archive_path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True, help="Release tag, for example v0.1.0")
    parser.add_argument("--output", type=Path, default=ROOT / ".temporary" / "dist")
    args = parser.parse_args()
    print(package_release(args.version, args.output.resolve()))


if __name__ == "__main__":
    main()
