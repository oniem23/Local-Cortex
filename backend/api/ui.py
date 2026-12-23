"""Serve guarded React entrypoints and assemble explicit legacy documents."""

from __future__ import annotations

import re
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse

from backend.core import config
from scripts.react_runtime import ui_is_fresh

router = APIRouter()
_INCLUDE = re.compile(r"<!--\s*include:\s*([^\s]+)\s*-->")


def render_document(ui_dir: Path) -> str:
    root = ui_dir.resolve()
    partials = (root / "partials").resolve()

    def expand(path: Path, stack: tuple[Path, ...]) -> str:
        if path in stack:
            raise ValueError("Cyclic UI fragment include")

        def include(match: re.Match[str]) -> str:
            target = (root / match.group(1)).resolve()
            if not target.is_relative_to(partials) or target.suffix != ".html":
                raise ValueError("UI fragments must be HTML files inside partials/")
            return expand(target, (*stack, path))

        return _INCLUDE.sub(include, path.read_text(encoding="utf-8"))

    entry = root / "index.html"
    if not entry.is_file():
        entry = root / "gui_html.html"
    return expand(entry, ())


@router.api_route("/ui/", methods=["GET", "HEAD"], include_in_schema=False, response_model=None)
@router.api_route(
    "/ui/index.html", methods=["GET", "HEAD"], include_in_schema=False, response_model=None
)
@router.api_route(
    "/ui/gui_html.html", methods=["GET", "HEAD"], include_in_schema=False, response_model=None
)
def document(request: Request) -> HTMLResponse | FileResponse:
    react_entry = config.UI_DIR.parent / "react" / "dist" / "index.html"
    root = config.UI_DIR.parent
    if (root / "react/src").is_dir() and not ui_is_fresh(root):
        response = HTMLResponse(
            "<h1>React build is missing or outdated</h1>"
            "<p>From the project root run <code>npm run dev</code> for hot reload, "
            "or <code>python3 run_localcortex.py</code> to build and start.</p>",
            status_code=503,
            headers={"Cache-Control": "no-store"},
        )
        if request.method == "HEAD":
            response.body = b""
        return response
    if react_entry.is_file():
        return FileResponse(react_entry, media_type="text/html", headers={"Cache-Control": "no-store"})
    response = HTMLResponse(render_document(config.UI_DIR))
    if request.method == "HEAD":
        response.body = b""
    return response


# Keep direct React HTML URLs behind the same freshness check as the canonical
# entry. Assets remain on the /ui/react static mount registered after this router.
@router.api_route("/ui/react", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui/react/", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui/react/index.html", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui", methods=["GET", "HEAD"], include_in_schema=False)
def ui_root() -> RedirectResponse:
    return RedirectResponse(url="/ui/index.html")


@router.api_route("/ui/legacy.html", methods=["GET", "HEAD"], include_in_schema=False)
def legacy_document(request: Request) -> HTMLResponse:
    response = HTMLResponse(render_document(config.UI_DIR))
    if request.method == "HEAD":
        response.body = b""
    return response
