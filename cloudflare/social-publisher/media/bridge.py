"""Render public data returned by the Owner verification endpoint."""
import hashlib
import json
import re
import secrets
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

BASE = Path(__file__).resolve().parent
RENDERS = BASE / "renders"
MAX_SOURCE = 15 * 1024 * 1024
MAX_RENDER = 64 * 1024 * 1024
JOBS = {}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def render_approved(verified):
    if not isinstance(verified, dict) or verified.get("status") != "approved_job_verified" or verified.get("ok") is not True:
        raise ValueError("An approved property is required.")
    property_id = verified.get("marketplacePropertyId", "")
    if not isinstance(property_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,140}", property_id):
        raise ValueError("Invalid property ID.")
    if verified.get("propertyId") != "smart_" + property_id:
        raise ValueError("Property IDs do not match.")
    source_url = verified.get("sourceVideoUrl", "")
    source = urlparse(source_url)
    if source.scheme != "https" or source.hostname != "ik.imagekit.io" or source.username or source.password:
        raise ValueError("Invalid source video URL.")
    try:
        with urllib.request.build_opener(NoRedirect).open(source_url, timeout=120) as response:
            video = response.read(MAX_SOURCE + 1)
    except (urllib.error.URLError, OSError):
        raise ValueError("The approved video could not be downloaded.") from None
    if len(video) > MAX_SOURCE:
        raise ValueError("Source video exceeds the local size limit.")
    public = verified.get("publicData") or {}
    facts = {}
    for key in ("propertyType", "transactionType", "city", "locality", "area", "price", "facing", "roadWidth"):
        value = public.get(key)
        if value is not None and value != "":
            facts[key] = str(value) if key != "price" else value
    if not facts:
        raise ValueError("No approved public facts were found.")
    RENDERS.mkdir(exist_ok=True)
    job = secrets.token_hex(16)
    output = RENDERS / (job + ".mp4")
    property_url = "https://jameenghar.com/?property=smart_" + property_id + "#properties"
    try:
        with tempfile.TemporaryDirectory(prefix="approved-", dir=BASE) as directory:
            temp = Path(directory)
            (temp / "source").write_bytes(video)
            (temp / "facts.json").write_text(json.dumps(facts))
            photo_args = []
            seen = set()
            for link in (public.get("photoUrls") or [])[:5]:
                parsed = urlparse(link)
                if parsed.scheme != "https" or parsed.netloc != "ik.imagekit.io":
                    raise ValueError("Invalid approved photo URL.")
                with urllib.request.build_opener(NoRedirect).open(link,timeout=25) as response:
                    data = response.read(5242881)
                if not data or len(data)>5242880:
                    raise ValueError("Invalid photo size.")
                digest = hashlib.sha256(data).digest()
                if digest in seen:
                    continue
                seen.add(digest)
                from PIL import Image
                file = temp / ("photo-" + str(len(seen)))
                file.write_bytes(data)
                with Image.open(file) as im:
                    if im.format not in ("JPEG","PNG","WEBP") or im.width*im.height>25000000 or getattr(im,"is_animated",False):
                        raise ValueError("Invalid photo.")
                    im.verify()
                photo_args.extend(["--photo", str(file)])
            result = subprocess.run([sys.executable, str(BASE / "render.py"), "--source", str(temp / "source"),
                "--facts", str(temp / "facts.json"), "--property-url", property_url, "--logo", str(BASE / "logo.png"),
                "--output", str(output), "--max-size-mb", "9", *photo_args], capture_output=True, text=True, timeout=900)
            if result.returncode:
                raise ValueError("Rendering failed. Check the approved video and public facts.")
            media = json.loads(result.stdout)
        if output.stat().st_size > 10 * 1024 * 1024:
            raise ValueError("Rendered video exceeds the local size limit.")
        JOBS[job] = {"propertyId": property_id, "source": source_url,
                     "digest": hashlib.sha256(output.read_bytes()).hexdigest()}
        return {"jobId": job, "propertyId": property_id, "sourceVideoUrl": source_url,
                "voiceSeconds": media["voiceSeconds"], "durationSeconds": media["durationSeconds"]}
    except Exception:
        output.unlink(missing_ok=True)
        raise


def render_file(job):
    record = JOBS.get(job)
    if not record:
        raise ValueError("Preview is no longer available. Render the job again.")
    path = RENDERS / (job + ".mp4")
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != record["digest"]:
        raise ValueError("The rendered video changed. Render it again.")
    return data
