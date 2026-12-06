"""Local static web server for NoteKeeper Web Companion.

Uses Python standard library only (http.server + socketserver.ThreadingTCPServer).
Strictly confines all served paths inside the `web/` directory.
"""

from __future__ import annotations

import argparse
import http.server
import mimetypes
import socketserver
import sys
import threading
import urllib.parse
import webbrowser
from pathlib import Path

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8772
REPO_ROOT = Path(__file__).resolve().parent
DEFAULT_WEB_DIR = REPO_ROOT / "web"

FALLBACK_LOCAL_CONFIG_JS = b"window.__NOTEKEEPER_FIREBASE_CONFIG__ = null;\n"

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".woff2": "font/woff2",
}


def resolve_web_path(raw_target: str, web_root: Path) -> tuple[str, Path | None]:
    """Safely resolve a URL request target strictly inside web_root.

    Returns a tuple of (status, resolved_path):
      - ("ok", Path): file exists inside web_root
      - ("local_config_fallback", Path): firebase-config.local.js is missing locally
      - ("forbidden", None): path traversal, hidden file, or invalid path syntax
      - ("not_found", None): target does not exist inside web_root
    """
    if "\x00" in raw_target:
        return ("forbidden", None)

    parsed_path = urllib.parse.urlsplit(raw_target).path
    decoded_path = urllib.parse.unquote(parsed_path)

    if "\x00" in decoded_path or "\\" in decoded_path or "\\" in parsed_path:
        return ("forbidden", None)

    raw_segments = [seg for seg in decoded_path.split("/") if seg not in ("", ".")]
    for segment in raw_segments:
        if segment == ".." or ":" in segment or segment.startswith("."):
            return ("forbidden", None)

    web_root_resolved = web_root.resolve()
    rel_path = Path("index.html") if not raw_segments else Path(*raw_segments)
    candidate = (web_root_resolved / rel_path).resolve()

    if not candidate.is_relative_to(web_root_resolved):
        return ("forbidden", None)

    if rel_path.as_posix() == "firebase-config.local.js":
        if candidate.is_file():
            return ("ok", candidate)
        return ("local_config_fallback", candidate)

    if candidate.is_dir():
        index_candidate = (candidate / "index.html").resolve()
        if index_candidate.is_relative_to(web_root_resolved) and index_candidate.is_file():
            return ("ok", index_candidate)
        return ("not_found", None)

    if not candidate.is_file():
        return ("not_found", None)

    return ("ok", candidate)


def guess_content_type(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext in CONTENT_TYPES:
        return CONTENT_TYPES[ext]
    guessed, _ = mimetypes.guess_type(file_path.name)
    return guessed or "application/octet-stream"


class NoteKeeperHTTPRequestHandler(http.server.BaseHTTPRequestHandler):
    """Serve static files from `web_dir` with traversal protection and cache headers."""

    server_version = "NoteKeeperWeb/1.0"
    web_dir: Path = DEFAULT_WEB_DIR
    quiet: bool = False

    def log_message(self, format: str, *args: object) -> None:
        if not self.quiet:
            super().log_message(format, *args)

    def do_GET(self) -> None:
        self._handle_request(send_body=True)

    def do_HEAD(self) -> None:
        self._handle_request(send_body=False)

    def _send_bytes(
        self,
        status_code: int,
        content_type: str,
        payload: bytes,
        *,
        cache_control: str = "no-cache",
        send_body: bool = True,
    ) -> None:
        try:
            self.send_response(status_code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", cache_control)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            if send_body:
                self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def _handle_request(self, *, send_body: bool) -> None:
        status, target_path = resolve_web_path(self.path, self.web_dir)

        if status == "forbidden":
            self._send_bytes(
                403,
                "text/plain; charset=utf-8",
                b"403 Forbidden\n",
                cache_control="no-store",
                send_body=send_body,
            )
            return

        if status == "local_config_fallback":
            self._send_bytes(
                200,
                "application/javascript; charset=utf-8",
                FALLBACK_LOCAL_CONFIG_JS,
                cache_control="no-store",
                send_body=send_body,
            )
            return

        if status != "ok" or target_path is None:
            self._send_bytes(
                404,
                "text/plain; charset=utf-8",
                b"404 Not Found\n",
                cache_control="no-store",
                send_body=send_body,
            )
            return

        try:
            data = target_path.read_bytes()
        except OSError:
            self._send_bytes(
                404,
                "text/plain; charset=utf-8",
                b"404 Not Found\n",
                cache_control="no-store",
                send_body=send_body,
            )
            return

        is_local_config = target_path.name == "firebase-config.local.js"
        cache_header = "no-store" if is_local_config else "no-cache"
        self._send_bytes(
            200,
            guess_content_type(target_path),
            data,
            cache_control=cache_header,
            send_body=send_body,
        )


class ReusableThreadingTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def create_server(
    host: str = DEFAULT_HOST,
    port: int = DEFAULT_PORT,
    web_dir: Path | None = None,
    quiet: bool = False,
) -> ReusableThreadingTCPServer:
    """Create a configured ThreadingTCPServer serving static assets from web_dir."""
    resolved_web_dir = (web_dir or DEFAULT_WEB_DIR).resolve()
    if not resolved_web_dir.is_dir():
        raise FileNotFoundError(f"Web directory does not exist: {resolved_web_dir}")

    class BoundHandler(NoteKeeperHTTPRequestHandler):
        pass

    BoundHandler.web_dir = resolved_web_dir
    BoundHandler.quiet = quiet
    return ReusableThreadingTCPServer((host, port), BoundHandler)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Run the NoteKeeper Web Companion local static server."
    )
    parser.add_argument(
        "--port",
        type=int,
        default=DEFAULT_PORT,
        help=f"Port to listen on (default: {DEFAULT_PORT})",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Do not automatically open the browser after starting.",
    )
    args = parser.parse_args(argv)

    if not (0 <= args.port <= 65535):
        print(f"ERROR: Invalid port {args.port}; expected 0..65535.", file=sys.stderr)
        return 2

    try:
        server = create_server(host=DEFAULT_HOST, port=args.port, web_dir=DEFAULT_WEB_DIR)
    except OSError as exc:
        print(f"ERROR: Could not bind {DEFAULT_HOST}:{args.port} ({exc})", file=sys.stderr)
        return 1
    except FileNotFoundError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    actual_port = server.server_address[1]
    url = f"http://{DEFAULT_HOST}:{actual_port}/"
    print(f"NoteKeeper Web Companion listening at {url}")
    print(f"Serving static files strictly from {DEFAULT_WEB_DIR}")
    print("Press Ctrl+C to stop.")

    if not args.no_browser:
        timer = threading.Timer(0.25, lambda: webbrowser.open(url))
        timer.daemon = True
        timer.start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down NoteKeeper Web Companion server.")
    finally:
        server.server_close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
