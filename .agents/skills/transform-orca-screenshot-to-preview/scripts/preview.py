#!/usr/bin/env python3
"""Prepare one local Orca Bot screenshot. Stdout is a JPEG path on success only."""
import argparse
from datetime import datetime
import hashlib
import json
import mmap
import os
from pathlib import Path
import subprocess
import tempfile
from uuid import UUID

# Estimates, not server configuration. Leave room for instructions and tool schemas.
ITEM_BUDGET = 28 * 1024 * 1024
NORMAL_LIMIT, DETAIL_LIMIT = 168_000, 224_000
MAX_PIXELS = 50_000_000
SIPS = "/usr/bin/sips"
CJPEG = next((p for p in ("/opt/homebrew/bin/cjpeg", "/usr/local/bin/cjpeg")
              if os.access(p, os.X_OK)), None)


def bot_home():
    root = (Path.home() / ".orca/bots").resolve()
    home = Path.cwd().resolve()
    if home.parent != root or not (home / "bot.json").is_file():
        raise ValueError("run in the current Orca bot's home directory")
    return home


def window_usage(data):
    """Count serialized bytes, including the most recent replacement history."""
    marker = b',"type":"compacted","payload":'
    pos = data.rfind(marker)
    while pos >= 0:
        start = data.rfind(b"\n", 0, pos) + 1
        if pos - start < 96 and data.find(b"\n", pos) >= 0:
            data.seek(start)
            break
        pos = data.rfind(marker, 0, pos)
    used, frames, last = 0, 0, None
    for row in iter(data.readline, b""):
        if not row.endswith(b"\n"):
            break
        prefix = row[:160]
        if marker in prefix or b',"type":"response_item","payload":' in prefix:
            used += len(row)
            frames += row.count(b'"type":"input_image"')
        elif b',"type":"event_msg","payload":{"type":"token_count"' in prefix:
            last = row
    # If token metadata is incomplete, still respect the measured byte count.
    try:
        info = json.loads(last)["payload"]["info"]
        current = int(info["last_token_usage"]["input_tokens"])
        remaining = int(info["model_context_window"]) - current
    except (TypeError, KeyError, ValueError, OverflowError):
        return used, 258400, 1250
    # Blend in ten typical frames to smooth the start of a window.
    cadence = (current + 10 * 1250) // (frames + 10) if frames >= 10 else 1250
    return used, max(0, remaining), min(1800, max(550, cadence))


def thread_usage(home):
    """Look up just this thread, without indexing other bots' histories."""
    tid = os.getenv("CODEX_THREAD_ID") or os.getenv("CODEX_SESSION_ID")
    if not tid:
        return None
    try:
        uid = UUID(tid)
        if uid.version != 7 or str(uid) != tid:
            return None
        date = datetime.fromtimestamp(int(uid.hex[:12], 16) / 1000)
        codex = Path(os.getenv("CODEX_HOME") or Path.home() / ".codex").expanduser()
        directory = codex / "sessions" / date.strftime("%Y/%m/%d")
        path = next(directory.glob("rollout-*-" + tid + ".jsonl"), None)
        if path is None or path.is_symlink():
            return None
        with path.open("rb") as stream:
            first = json.loads(stream.readline(1024 * 1024))
            meta = first["payload"]
            if (first["type"] != "session_meta" or meta["id"] != tid
                    or Path(meta["cwd"]).resolve() != home
                    or meta["originator"] != "orca_desktop"):
                return None
            with mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as data:
                return window_usage(data)
    except (ValueError, TypeError, KeyError, OSError, OverflowError):
        return None


def budget(usage, detail):
    if usage is None:
        return 192_000 if detail else 128_000
    used, remaining, cadence = usage
    # Reserve future text and account for Base64 expansion. Small crops often
    # mean more images fit in one context, so use this bot's observed pace.
    available = ITEM_BUDGET - used - 9 * remaining
    if available < 64_000:
        raise ValueError("little request space left; use text until context compaction")
    slots = max(1, (remaining + cadence - 1) // cadence)
    share = available * 3 // (4 * slots)
    if detail:
        share += min(share // 2, max(0, share - 72_000))
    preferred = max(40_000 if cadence < 720 else 48_000, share // 8000 * 8000)
    return min(DETAIL_LIMIT if detail else NORMAL_LIMIT, preferred, available * 3 // 4)


def edges(size, detail):
    native = max(size)
    sizes = (1600 if detail else 1280, 1080, 960, 800, 640, 480, 320)
    return list(dict.fromkeys(min(native, edge) for edge in sizes))


def settings(detail):
    # Use 4:4:4 for lettering and thin lines. Try chroma subsampling before resizing.
    if detail:
        yield from ((95, 0), (92, 0))
    yield from ((89, 0), (86, 0), (82, 0), (81, 2), (76, 2), (69, 2))


def check_bounds(size, crop):
    w, h = size
    if min(w, h) < 1 or w * h > MAX_PIXELS:
        raise ValueError("unsupported screenshot dimensions")
    if crop:
        x, y, cw, ch = crop
        if min(x, y) < 0 or min(cw, ch) < 1 or x + cw > w or y + ch > h:
            raise ValueError("crop outside screenshot")


def jpeg_ok(path, limit):
    if path.is_symlink() or not path.is_file() or not 4 < path.stat().st_size <= limit:
        return False
    data = path.read_bytes()
    return data.startswith(b"\xff\xd8") and data.endswith(b"\xff\xd9")


def encode_pillow(source, target, crop, detail, limit):
    try:
        from PIL import Image
    except ImportError as exc:
        raise ValueError("this Python needs Pillow on systems without sips") from exc
    with Image.open(source, formats=["PNG", "JPEG"]) as image:
        check_bounds(image.size, crop)
        if crop:
            x, y, w, h = crop
            image = image.crop((x, y, x + w, y + h))
        rgb = image.convert("RGB")
        rgb.info.clear()
    for edge in edges(rgb.size, detail):
        frame = rgb
        if edge < max(rgb.size):
            scale = edge / max(rgb.size)
            size = tuple(max(1, round(d * scale)) for d in rgb.size)
            frame = rgb.resize(size, Image.Resampling.LANCZOS)
        for quality, sampling in settings(detail):
            frame.save(target, "JPEG", quality=quality, subsampling=sampling,
                       optimize=True, progressive=True)
            if jpeg_ok(target, limit):
                return
    raise ValueError("cannot fit image within the current byte budget")


def sips(*args):
    result = subprocess.run([SIPS, *map(str, args)], capture_output=True,
                            check=True, timeout=15)
    return result.stdout.decode("utf-8", "replace")


def encode_mac(source, target, crop, detail, limit):
    dimensions = sips("-g", "pixelWidth", "-g", "pixelHeight", source)
    dims = dict(line.strip().split(": ", 1) for line in dimensions.splitlines()
                if line.strip().startswith(("pixelWidth: ", "pixelHeight: ")))
    size = int(dims["pixelWidth"]), int(dims["pixelHeight"])
    check_bounds(size, crop)
    if crop:
        x, y, w, h = crop
        cropped = target.with_suffix(".png")
        sips("--cropOffset", y, x, "-c", h, w, "-s", "format", "png",
             source, "--out", cropped)
        source, size = cropped, (w, h)
    tga = target.with_suffix(".tga")
    turbo = CJPEG
    for edge in edges(size, detail):
        scale = ["-Z", edge] if max(size) > edge else []
        if turbo:
            try:
                sips(*scale, "-s", "format", "tga", source, "--out", tga)
                for quality, sampling in settings(detail):
                    subprocess.run([turbo, "-targa", "-sample", "2x2" if sampling else "1x1",
                                    "-optimize", "-progressive", "-quality", str(quality),
                                    "-outfile", target, tga], capture_output=True,
                                   check=True, timeout=10)
                    if jpeg_ok(target, limit):
                        return
                continue
            except (OSError, subprocess.SubprocessError):
                turbo = None
        for quality in ((94, 84) if detail else ()) + (72, 65, 58, 50, 42):
            sips(*scale, "-s", "format", "jpeg", "-s", "formatOptions", quality,
                 source, "--out", target)
            if jpeg_ok(target, limit):
                return
    raise ValueError("cannot fit image within the current byte budget")


def preview(source, crop=None, detail=False):
    home = bot_home()
    original = source.expanduser()
    source = original.resolve(strict=True)
    if (not source.is_file() or source.suffix.lower() not in (".png", ".jpeg", ".jpg")
            or any("private" in p.name.casefold() for p in (original, source))):
        raise ValueError("use a non-private PNG or JPEG screenshot")
    with source.open("rb") as stream:
        if not stream.read(8).startswith((b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff")):
            raise ValueError("expected PNG or JPEG data")
    detail = detail or crop is not None
    limit = budget(thread_usage(home), detail)
    encode = encode_mac if os.access(SIPS, os.X_OK) else encode_pillow
    info = source.stat()
    key = (str(source), info.st_mtime_ns, info.st_size, crop, detail, limit, encode.__name__, 3)
    basename = hashlib.sha256(repr(key).encode()).hexdigest()[:24]
    cache = home / ".codex" / "preview-cache"
    if cache.resolve() != cache:
        raise ValueError("the preview cache must stay in this bot's home")
    cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = cache / (basename + ".jpg")
    if not jpeg_ok(target, limit):
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            temp = Path(tmp) / "candidate.jpg"
            encode(source, temp, crop, detail, limit)
            temp.chmod(0o600)
            os.replace(temp, target)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("screenshot", type=Path)
    parser.add_argument("--crop", nargs=4, type=int, metavar=("X", "Y", "WIDTH", "HEIGHT"))
    parser.add_argument("--detail", action="store_true", help="retain more detail for a critical view")
    args = parser.parse_args()
    try:
        print(preview(args.screenshot, args.crop, args.detail))
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as exc:
        reason = str(exc) if isinstance(exc, ValueError) else "cannot convert this screenshot"
        parser.exit(1, "Preview unavailable. Keep the original local. " + reason + "\n")


if __name__ == "__main__":
    main()
