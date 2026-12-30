#!/usr/bin/env python3
"""Render a local, branded JameenGhar video from approved public facts."""
import argparse
import json
import re
import subprocess
import tempfile
import wave
from pathlib import Path
from urllib.parse import urlparse

import imageio_ffmpeg
import soundfile as sf
from PIL import Image, ImageDraw, ImageFont, ImageOps
from kokoro_onnx import Kokoro

BASE = Path(__file__).resolve().parent
ALLOWED = {"propertyType", "transactionType", "city", "locality", "area", "price", "facing", "roadWidth"}
PRIVATE = re.compile(r"@|(?:\+?\d[\d ()-]{8,}\d)|\b\d{1,3}\.\d{4,}\b|[\r\n\x00-\x1f]")


def read_facts(path):
    facts = json.loads(path.read_text())
    if not isinstance(facts, dict) or not facts or set(facts) - ALLOWED:
        raise ValueError("Facts must contain only approved public fields.")
    for key, value in facts.items():
        if key == "price":
            if type(value) not in (int, float) or not 0 <= value < 1e15:
                raise ValueError("Price must be a nonnegative number.")
        elif not isinstance(value, str) or not value.strip() or len(value) > 80 or PRIVATE.search(value):
            raise ValueError("Invalid or potentially private fact: " + key)
    return facts


def narration(facts):
    parts = ["Explore this property on JameenGhar."]
    for key, phrase in (("propertyType", "Property type"), ("transactionType", "Available for"),
                        ("city", "City"), ("locality", "Locality"), ("area", "Area"),
                        ("facing", "Facing"), ("roadWidth", "Road width")):
        if key in facts:
            parts.append(f"{phrase}: {facts[key]}.")
    if "price" in facts:
        parts.append(f"Listed price: {facts['price']:g} rupees.")
    return " ".join(parts)


def media_info(ffmpeg, path):
    result = subprocess.run([ffmpeg, "-hide_banner", "-i", str(path)], capture_output=True, text=True)
    info = result.stderr
    match = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", info)
    if not match:
        raise ValueError("Could not read media duration.")
    hours, minutes, seconds = map(float, match.groups())
    return hours * 3600 + minutes * 60 + seconds, info


def gold_cards(temp, facts):
    gold = "#edc77e"
    for ending in (False, True):
        card = Image.new("RGB", (1080, 1920), "#090807")
        pen = ImageDraw.Draw(card)
        for inset in (34, 45):
            pen.rectangle((inset, inset, 1080-inset, 1920-inset), outline=gold, width=2)
        for sign in (-1, 1):
            for i in range(13):
                x = 540 + sign*i*44
                pen.line((x, 45, x, 465-26*i), fill="#72542c", width=2)
            pen.line((540,465,540+sign*495,165),fill=gold,width=6)
            pen.line((540,1480,540+sign*495,1780),fill=gold,width=6)
        def label(value, y, size, color=gold):
            while size > 10:
                try:
                    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia.ttf",size)
                except OSError:
                    font = ImageFont.load_default(size=size)
                if pen.textlength(value, font=font) < 938:
                    break
                size -= 2
            pen.text((540,y),value,fill=color,font=font,anchor="mm")
        pen.line([(345,740),(540,610),(735,740)],fill=gold,width=9)
        pen.line([(411,704),(411,834),(669,834),(669,704)],fill=gold,width=7)
        label("JameenGhar.com" if ending else "JameenGhar",975,110)
        pen.line((340,1080,740,1080),fill=gold,width=2)
        label("Arrange a site visit" if ending else facts.get("propertyType","Property"),1180,66,"#fff1db")
        label("MESSAGE US" if ending else "  ·  ".join(filter(None,[facts.get("locality"),facts.get("city")])),1310,48)
        card.save(temp / ("end.png" if ending else "cover.png"))


def make_overlay(logo_path, url, output):
    canvas = Image.new("RGBA", (1080, 1920), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle((0, 1720, 1080, 1920), fill=(12, 24, 38, 235))
    with Image.open(logo_path) as original:
        logo = ImageOps.contain(original.convert("RGBA"), (150, 150))
    canvas.alpha_composite(logo, (24, 1742))
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 31)
        title = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 40)
    except OSError:
        font, title = ImageFont.load_default(size=28), ImageFont.load_default(size=36)
    draw.text((195, 1740), "JameenGhar.com", font=title, fill="white")
    lines, line = [], ""
    for char in url:
        if draw.textlength(line + char, font=font) > 855:
            lines.append(line)
            line = ""
        line += char
    if line:
        lines.append(line)
    if len(lines) > 2:
        raise ValueError("Property URL is too long for the footer.")
    for index, line in enumerate(lines):
        draw.text((195, 1798 + index * 34), line, font=font, fill=(218, 233, 247, 255))
    canvas.save(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path, help="Original approved local property video")
    parser.add_argument("--facts", required=True, type=Path, help="JSON with approved public facts")
    parser.add_argument("--property-url", required=True)
    parser.add_argument("--logo", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--voice", default="af_sarah")
    parser.add_argument("--legacy", action="store_true", help="Use original length instead of the buyer walkthrough")
    parser.add_argument("--photo", action="append", type=Path, default=[])
    parser.add_argument("--max-size-mb", type=float, help="Target size for upload, in MiB")
    args = parser.parse_args()
    url = urlparse(args.property_url)
    if url.scheme != "https" or url.hostname not in ("jameenghar.com", "www.jameenghar.com") or url.username or url.password:
        raise ValueError("Use the official HTTPS property URL.")
    if args.output.exists():
        raise ValueError("Output already exists. Choose a new path.")
    facts = read_facts(args.facts)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    duration, info = media_info(ffmpeg, args.source)
    if "Video:" not in info or not 3 <= duration <= 60.5:
        raise ValueError("Source must be an approved video of 3 to 60 seconds.")
    if not args.legacy:
        from story45 import render
        args.output.parent.mkdir(parents=True,exist_ok=True)
        print(json.dumps(render(facts,args.property_url,args.output,args.logo,source=args.source,photos=args.photo,mb=args.max_size_mb or 9)))
        return
    duration = min(duration, 60)
    model = BASE / "models/kokoro-v1.0.int8.onnx"
    voices = BASE / "models/voices-v1.0.bin"
    if not model.exists() or not voices.exists():
        raise ValueError("Kokoro model or voices are missing.")
    with tempfile.TemporaryDirectory(prefix="jameenghar-render-") as temp:
        temp = Path(temp)
        speech, overlay = temp / "voice.wav", temp / "overlay.png"
        engine = Kokoro(str(model), str(voices))
        samples, rate = engine.create(narration(facts), voice=args.voice, speed=1.0, lang="en-us")
        sf.write(speech, samples, rate)
        with wave.open(str(speech)) as audio:
            speech_seconds = audio.getnframes() / audio.getframerate()
        if speech_seconds + 0.5 > duration:
            raise ValueError("Narration is longer than the source clip. Reduce the public facts.")
        gold_cards(temp, facts)
        make_overlay(args.logo, args.property_url, overlay)
        filters = ("[0:v]scale=1080:1920:force_original_aspect_ratio=decrease,"
                   "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x0b0907,setsar=1[base];"
                   "[base][2:v]overlay=0:0[branded];"
                   "[3:v]split[left][right];[left]crop=540:1920:0:0[l];[right]crop=540:1920:540:0[r];"
                   "[branded][l]overlay=x='-540*clip((t-1.6)/1.1,0,1)'[a];"
                   "[a][r]overlay=x='540+540*clip((t-1.6)/1.1,0,1)'[b];"
                   f"[4:v]format=rgba,fade=in:st={duration-2.4}:d=0.6:alpha=1[end];"
                   "[b][end]overlay=0:0,format=yuv420p[out]")
        args.output.parent.mkdir(parents=True, exist_ok=True)
        video_options = ["-crf", "23"]
        if args.max_size_mb is not None:
            if not 1 <= args.max_size_mb <= 64:
                raise ValueError("Maximum size must be between 1 and 64 MiB.")
            bitrate = min(5_000_000, int(args.max_size_mb * 1024 * 1024 * 8 / duration * 0.88 - 128_000))
            video_options = ["-b:v", str(bitrate), "-maxrate", str(int(bitrate * 1.1)), "-bufsize", str(bitrate * 2)]
        subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-n",
                        "-i", str(args.source), "-i", str(speech), "-loop", "1", "-i", str(overlay),
                        "-loop", "1", "-i", str(temp / "cover.png"), "-loop", "1", "-i", str(temp / "end.png"),
                        "-filter_complex", filters, "-map", "[out]", "-map", "1:a",
                        "-af", "apad", "-t", str(duration), "-r", "30", "-c:v", "libx264",
                        "-preset", "fast", *video_options, "-c:a", "aac", "-b:a", "128k",
                        "-movflags", "+faststart", str(args.output)], check=True)
    output_duration, output_info = media_info(ffmpeg, args.output)
    if "1080x1920" not in output_info or "Audio:" not in output_info or "h264" not in output_info:
        raise ValueError("Rendered output failed video or audio verification.")
    print(json.dumps({"output": str(args.output), "durationSeconds": output_duration,
                      "voiceSeconds": round(speech_seconds, 2), "privacyReview": "required"}))


if __name__ == "__main__":
    main()
