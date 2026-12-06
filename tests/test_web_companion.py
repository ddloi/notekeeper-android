"""Unit and integration tests for NoteKeeper Web Companion and Firebase sync tooling."""

from __future__ import annotations

import http.client
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.sync_firebase_web_config import sync_firebase_web_config  # noqa: E402
from web_server import create_server, resolve_web_path  # noqa: E402


class TestSyncFirebaseWebConfig(unittest.TestCase):
    def test_sync_generates_valid_js_and_never_prints_secrets(self) -> None:
        fake_api_key = "FAKE_SYNTHETIC_API_KEY_987654321"
        fake_app_id = "1:999888777666:android:abcdef1234567890"
        fake_project_id = "synthetic-notekeeper-demo"
        fake_bucket = "synthetic-notekeeper-demo.firebasestorage.app"
        fake_project_number = "999888777666"

        sample_google_services = {
            "project_info": {
                "project_number": fake_project_number,
                "project_id": fake_project_id,
                "storage_bucket": fake_bucket,
            },
            "client": [
                {
                    "client_info": {
                        "mobilesdk_app_id": fake_app_id,
                    },
                    "api_key": [
                        {
                            "current_key": fake_api_key,
                        }
                    ],
                }
            ],
        }

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_root = Path(tmp_dir)
            input_path = tmp_root / "google-services.json"
            output_path = tmp_root / "web" / "firebase-config.local.js"
            input_path.write_text(json.dumps(sample_google_services), encoding="utf-8")

            # Direct Python API test
            returned_project = sync_firebase_web_config(input_path, output_path)
            self.assertEqual(returned_project, fake_project_id)
            self.assertTrue(output_path.is_file())

            # Subprocess CLI test to verify stdout/stderr redaction
            output_path.unlink()
            proc = subprocess.run(
                [
                    sys.executable,
                    str(REPO_ROOT / "scripts" / "sync_firebase_web_config.py"),
                    "--input",
                    str(input_path),
                    "--output",
                    str(output_path),
                ],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, msg=proc.stderr)
            self.assertIn(f"OK: generated", proc.stdout)
            self.assertIn(f"project_id={fake_project_id}", proc.stdout)
            self.assertNotIn(fake_api_key, proc.stdout)
            self.assertNotIn(fake_api_key, proc.stderr)
            self.assertNotIn(fake_app_id, proc.stdout)
            self.assertNotIn(fake_app_id, proc.stderr)

            content = output_path.read_text(encoding="utf-8")
            marker = "window.__NOTEKEEPER_FIREBASE_CONFIG__ = "
            self.assertIn(marker, content)
            json_part = content.split(marker, 1)[1].strip()
            if json_part.endswith(";"):
                json_part = json_part[:-1]
            parsed = json.loads(json_part)

            self.assertEqual(
                parsed,
                {
                    "apiKey": fake_api_key,
                    "authDomain": f"{fake_project_id}.firebaseapp.com",
                    "projectId": fake_project_id,
                    "storageBucket": fake_bucket,
                    "messagingSenderId": fake_project_number,
                    "appId": fake_app_id,
                },
            )

    def test_sync_rejects_missing_required_fields(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_root = Path(tmp_dir)
            input_path = tmp_root / "google-services.json"
            output_path = tmp_root / "firebase-config.local.js"
            input_path.write_text(json.dumps({"project_info": {}}), encoding="utf-8")

            with self.assertRaises(ValueError):
                sync_firebase_web_config(input_path, output_path)
            self.assertFalse(output_path.exists())


class TestWebServer(unittest.TestCase):
    def _start_server(self, web_dir: Path):
        server = create_server(host="127.0.0.1", port=0, web_dir=web_dir, quiet=True)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        return server, port, thread

    def _request(self, port: int, target: str) -> tuple[int, dict[str, str], bytes]:
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            conn.request("GET", target)
            resp = conn.getresponse()
            body = resp.read()
            headers = {k.lower(): v for k, v in resp.getheaders()}
            return resp.status, headers, body
        finally:
            conn.close()

    def test_serves_static_assets_and_blocks_path_traversal(self) -> None:
        web_dir = REPO_ROOT / "web"
        server, port, thread = self._start_server(web_dir)
        try:
            status, headers, body = self._request(port, "/")
            self.assertEqual(status, 200)
            self.assertIn("text/html", headers.get("content-type", ""))
            html = body.decode("utf-8")
            self.assertIn("<title>NoteKeeper — Ứng dụng ghi chú đồng bộ Firebase</title>", html)
            self.assertIn('<meta name="description"', html)

            status_css, headers_css, _ = self._request(port, "/styles.css")
            self.assertEqual(status_css, 200)
            self.assertIn("text/css", headers_css.get("content-type", ""))

            status_js, headers_js, _ = self._request(port, "/app.js")
            self.assertEqual(status_js, 200)
            self.assertIn("application/javascript", headers_js.get("content-type", ""))

            traversal_targets = [
                "/../app/google-services.json",
                "/..%2fapp/google-services.json",
                "/..%2Fapp%2Fgoogle-services.json",
                "/..%5capp%5cgoogle-services.json",
                "/%2e%2e/web_server.py",
                "/.git/HEAD",
            ]
            for target in traversal_targets:
                t_status, _, t_body = self._request(port, target)
                self.assertEqual(t_status, 403, msg=f"Expected 403 for {target}, got {t_status}")
                self.assertNotIn(b"project_info", t_body)
                self.assertNotIn(b"ThreadingTCPServer", t_body)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)

    def test_local_config_headers_and_missing_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_web = Path(tmp_dir) / "web"
            tmp_web.mkdir()
            (tmp_web / "index.html").write_text("<title>Test</title>", encoding="utf-8")

            server, port, thread = self._start_server(tmp_web)
            try:
                status, headers, body = self._request(port, "/firebase-config.local.js")
                self.assertEqual(status, 200)
                self.assertEqual(headers.get("cache-control"), "no-store")
                self.assertIn("application/javascript", headers.get("content-type", ""))
                self.assertEqual(
                    body.decode("utf-8").strip(),
                    "window.__NOTEKEEPER_FIREBASE_CONFIG__ = null;",
                )

                # Create a synthetic local config and ensure no-store header persists
                local_cfg = tmp_web / "firebase-config.local.js"
                local_cfg.write_text(
                    'window.__NOTEKEEPER_FIREBASE_CONFIG__ = {"projectId": "demo"};\n',
                    encoding="utf-8",
                )
                status2, headers2, body2 = self._request(port, "/firebase-config.local.js")
                self.assertEqual(status2, 200)
                self.assertEqual(headers2.get("cache-control"), "no-store")
                self.assertIn('"projectId": "demo"', body2.decode("utf-8"))
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=2)

    def test_resolve_web_path_rejects_escape(self) -> None:
        web_dir = REPO_ROOT / "web"
        self.assertEqual(resolve_web_path("/../app/google-services.json", web_dir), ("forbidden", None))
        self.assertEqual(resolve_web_path("/..%2fapp/google-services.json", web_dir), ("forbidden", None))
        self.assertEqual(resolve_web_path("/C:/Windows/win.ini", web_dir), ("forbidden", None))


class TestRepoHygieneAndFrontendSyntax(unittest.TestCase):
    def test_local_firebase_config_is_gitignored_and_untracked(self) -> None:
        ignore_proc = subprocess.run(
            ["git", "check-ignore", "web/firebase-config.local.js"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            ignore_proc.returncode,
            0,
            msg=f"web/firebase-config.local.js must be gitignored: {ignore_proc.stderr}",
        )

        tracked_proc = subprocess.run(
            ["git", "ls-files", "web/firebase-config.local.js", "app/google-services.json"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertEqual(tracked_proc.stdout.strip(), "")

    def test_javascript_syntax_with_node_if_available(self) -> None:
        node_bin = shutil.which("node")
        if not node_bin:
            self.skipTest("node is not installed in PATH")

        for js_rel in ("web/app.js", "web/firebase-config.example.js"):
            proc = subprocess.run(
                [node_bin, "--check", str(REPO_ROOT / js_rel)],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, msg=f"{js_rel} failed node --check: {proc.stderr}")

    def test_frontend_schema_alignment_and_xss_safety(self) -> None:
        app_js = (REPO_ROOT / "web" / "app.js").read_text(encoding="utf-8")
        for expected_token in (
            "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js",
            "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js",
            "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js",
            '"mynotes"',
            '"trash"',
            "deletedDate",
            "writeBatch",
            "failed-precondition",
            "permission-denied",
            "sendEmailVerification",
            "sendPasswordResetEmail",
        ):
            self.assertIn(expected_token, app_js)

        self.assertNotIn("innerHTML", app_js)

    def test_opens_workspace_without_login_by_default(self) -> None:
        index_html = (REPO_ROOT / "web" / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="authSection" class="auth-section hidden"', index_html)
        self.assertIn('id="workspaceSection" class="workspace-section"', index_html)

        app_js = (REPO_ROOT / "web" / "app.js").read_text(encoding="utf-8")
        self.assertIn('mode: "demo"', app_js)
        bootstrap_tail = app_js.split("function bootstrap()", 1)[1]
        self.assertIn("syncStateFromDemoStore()", bootstrap_tail)


if __name__ == "__main__":
    unittest.main()
