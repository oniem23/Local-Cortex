"""Serve the guarded React document and compatibility redirects."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse

from backend.core import config
from scripts.react_runtime import ui_is_fresh

router = APIRouter()


@router.api_route("/ui/", methods=["GET", "HEAD"], include_in_schema=False, response_model=None)
@router.api_route(
    "/ui/index.html", methods=["GET", "HEAD"], include_in_schema=False, response_model=None
)
def document(request: Request) -> HTMLResponse | FileResponse:
    root = config.UI_DIR.parent
    react_entry = config.UI_DIR / "dist" / "index.html"
    if not react_entry.is_file() or ((root / "react/src").is_dir() and not ui_is_fresh(root)):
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
    return FileResponse(react_entry, media_type="text/html", headers={"Cache-Control": "no-store"})


# Old bookmarks resolve to the React document; no legacy assembler or static mount remains.
@router.api_route("/ui/react", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui/react/", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui/react/index.html", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui/gui_html.html", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui/legacy.html", methods=["GET", "HEAD"], include_in_schema=False)
@router.api_route("/ui", methods=["GET", "HEAD"], include_in_schema=False)
def ui_root() -> RedirectResponse:
    return RedirectResponse(url="/ui/index.html")
