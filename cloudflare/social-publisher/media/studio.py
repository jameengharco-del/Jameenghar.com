#!/usr/bin/env python3
"""Local only interface for the JameenGhar renderer."""
import argparse
import cgi
import html
import json
import secrets
import shutil
import subprocess
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlparse
import bridge

BASE = Path(__file__).resolve().parent
RENDERS = BASE / "renders"
TOKEN = secrets.token_urlsafe(32)
MAX_BYTES = 100 * 1024 * 1024
FIELDS = ("propertyType", "transactionType", "city", "locality", "area", "price", "facing", "roadWidth")
OWNER_ORIGIN = "https://jameenghar.com"


class Handler(BaseHTTPRequestHandler):
    def api_response(self, data, status=200):
        body = json.dumps(data).encode()
        self.send_response(status)
        if self.headers.get("Origin") == OWNER_ORIGIN:
            self.send_header("Access-Control-Allow-Origin", OWNER_ORIGIN)
            self.send_header("Vary", "Origin")
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        allowed = self.path == "/render-approved" or self.path.startswith("/render-file/")
        if not self.valid_host() or self.headers.get("Origin") != OWNER_ORIGIN or not allowed:
            return self.api_response({"error": "Origin not allowed."}, 403)
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", OWNER_ORIGIN)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Vary", "Origin")
        self.end_headers()

    def send_page(self, body, status=200):
        data = ("<!doctype html><html lang='en'><meta charset='utf-8'>"
                "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                "<title>JameenGhar Renderer</title><style>"
                "body{font:16px system-ui;background:#f1f5f9;color:#152638;margin:0}"
                "main{max-width:650px;margin:40px auto;padding:28px;background:white;border-radius:16px}"
                "label{display:block;margin:14px 0 5px}input,select{box-sizing:border-box;width:100%;padding:10px;border:1px solid #b7c4d2;border-radius:6px}"
                "button{margin-top:20px;background:#155e75;color:white;border:0;border-radius:8px;padding:12px 20px;font-size:16px;cursor:pointer}"
                "a{color:#155e75}small{color:#475569}</style><main>" + body + "</main></html>").encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def valid_host(self):
        return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"

    def do_GET(self):
        if not self.valid_host():
            return self.send_page("Invalid host.", 403)
        path = urlparse(self.path).path
        if path.startswith("/render-file/"):
            if self.headers.get("Origin") != OWNER_ORIGIN:
                return self.api_response({"error": "Origin not allowed."}, 403)
            job = path.removeprefix("/render-file/")
            try:
                data = bridge.render_file(job)
            except (ValueError, OSError):
                return self.api_response({"error": "Rendered video unavailable."}, 404)
            self.send_response(200)
            self.send_header("Access-Control-Allow-Origin", OWNER_ORIGIN)
            self.send_header("Vary", "Origin")
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return
        if path.startswith("/preview/") or path.startswith("/stream/"):
            kind, job = path.strip("/").split("/", 1)
            if job not in bridge.JOBS:
                return self.send_page("Preview is no longer available. Render the job again.", 404)
            if kind == "preview":
                return self.send_page("<h1>Review rendered video</h1><p>Check the entire video for private details. "
                                      "Return to Smart Matching to confirm the upload.</p>"
                                      f"<video controls playsinline style='width:100%;max-height:70vh' src='/stream/{job}'></video>")
            file = RENDERS / (job + ".mp4")
            if not file.is_file():
                return self.send_page("Video not found.", 404)
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Length", str(file.stat().st_size))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            with file.open("rb") as stream:
                shutil.copyfileobj(stream, self.wfile)
            return
        if path.startswith("/download/"):
            name = path.removeprefix("/download/")
            if len(name) != 32 or any(c not in "0123456789abcdef" for c in name):
                return self.send_page("File not found.", 404)
            file = RENDERS / (name + ".mp4")
            if not file.is_file():
                return self.send_page("File not found.", 404)
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Disposition", 'attachment; filename="JameenGhar-video.mp4"')
            self.send_header("Content-Length", str(file.stat().st_size))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            with file.open("rb") as stream:
                shutil.copyfileobj(stream, self.wfile)
            return
        if path != "/":
            return self.send_page("Page not found.", 404)
        fields = "".join(f"<label>{html.escape(key)}<input name='{key}' maxlength='80'></label>" for key in FIELDS)
        self.send_page("<h1>JameenGhar Renderer</h1><p>Original video aur sirf public facts use karein. "
                       "Video isi Mac par render hota hai.</p><form method='post' enctype='multipart/form-data' "
                       "onsubmit=\"this.querySelector('button').disabled=true;this.querySelector('button').textContent='Rendering…'\">"
                       f"<input type='hidden' name='token' value='{TOKEN}'>"
                       "<label>Original property video<input type='file' name='source' accept='video/*' required></label>"
                       "<label>Official property URL<input type='url' name='url' placeholder='https://jameenghar.com/...' required></label>"
                       + fields + "<small>Property type, city aur doosre approved public facts bharein. "
                       "Phone, exact address aur private details na daalein.</small><br>"
                       "<button type='submit'>Render video</button></form>")

    def do_POST(self):
        if self.path == "/render-approved":
            if not self.valid_host() or self.headers.get("Origin") != OWNER_ORIGIN:
                return self.api_response({"error": "Origin not allowed."}, 403)
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 65536:
                    raise ValueError("Invalid request size.")
                body = json.loads(self.rfile.read(size))
                result = bridge.render_approved(body)
                return self.api_response(result)
            except (ValueError, KeyError, TypeError, subprocess.TimeoutExpired) as error:
                return self.api_response({"error": str(error)}, 400)
        if not self.valid_host() or self.path != "/":
            return self.send_page("Invalid request.", 403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BYTES:
                return self.send_page("Video must be under 100 MB.", 413)
            if not self.headers.get("Content-Type", "").startswith("multipart/form-data;"):
                return self.send_page("Invalid form.", 400)
            form = cgi.FieldStorage(fp=self.rfile, headers=self.headers,
                                    environ={"REQUEST_METHOD": "POST", "CONTENT_TYPE": self.headers["Content-Type"],
                                             "CONTENT_LENGTH": str(size)})
            if form.getfirst("token") != TOKEN:
                return self.send_page("Invalid form token.", 403)
            source = form["source"]
            if not source.file:
                raise ValueError("Original video is required.")
            facts = {key: form.getfirst(key).strip() for key in FIELDS if form.getfirst(key, "").strip()}
            if "price" in facts:
                facts["price"] = float(facts["price"])
            if not facts:
                raise ValueError("At least one public fact is required.")
            RENDERS.mkdir(exist_ok=True)
            name = secrets.token_hex(16)
            import tempfile
            with tempfile.TemporaryDirectory(prefix="job-", dir=BASE) as temp:
                temp = Path(temp)
                video = temp / "source"
                with video.open("wb") as target:
                    shutil.copyfileobj(source.file, target)
                fact_file = temp / "facts.json"
                fact_file.write_text(json.dumps(facts))
                result = subprocess.run([sys.executable, str(BASE / "render.py"), "--source", str(video),
                    "--facts", str(fact_file), "--property-url", form.getfirst("url", ""),
                    "--logo", str(BASE / "logo.png"), "--output", str(RENDERS / (name + ".mp4"))],
                    capture_output=True, text=True, timeout=900)
                if result.returncode:
                    (RENDERS / (name + ".mp4")).unlink(missing_ok=True)
                    raise ValueError("Rendering failed. Check the video, URL and public facts. " +
                                     result.stderr.splitlines()[-1][:200] if result.stderr else "Rendering failed.")
            self.send_page("<h1>Video ready</h1><p>AI voice-over included. Please review the video for private details.</p>"
                           f"<p><a href='/download/{name}'>Download MP4</a></p><a href='/'>Render another video</a>")
        except (ValueError, KeyError, TypeError, subprocess.TimeoutExpired) as error:
            self.send_page("<h1>Render could not finish</h1><p>" + html.escape(str(error)) +
                           "</p><a href='/'>Return to form</a>", 400)

    def log_message(self, format, *args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    server = HTTPServer(("127.0.0.1", args.port), Handler)
    address = f"http://127.0.0.1:{server.server_port}/"
    print("JameenGhar Renderer: " + address, flush=True)
    print("Keep this window open while rendering. Press Control+C to stop.", flush=True)
    if not args.no_open:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    main()
