"""Make a bounded visual-review sheet without modifying the input images."""

import argparse
from io import BytesIO
from math import ceil, sqrt
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


def preview(paths, limit):
    if not 1 <= len(paths) <= 12:
        raise ValueError("Choose 1–12 local frames. Split longer series by viewpoint.")
    if not 8192 <= limit <= 360000:
        raise ValueError("Use a JPEG budget between 8192 and 360000 bytes.")
    columns = min(3, ceil(sqrt(len(paths))))
    rows = ceil(len(paths) / columns)
    w = min(680, 1080 // columns)
    h = min(440, 1000 // rows)
    sheet = Image.new("RGB", (w * columns, h * rows), "#1b2021")
    draw = ImageDraw.Draw(sheet)
    for i, path in enumerate(paths):
        x, y = i % columns * w, i // columns * h
        with Image.open(path) as raw:
            raw.draft("RGB", (w, h))
            raw.thumbnail((w - 6, h - 22), Image.Resampling.LANCZOS)
            frame = ImageOps.exif_transpose(raw).convert("RGB")
            frame.thumbnail((w - 6, h - 22), Image.Resampling.LANCZOS)
            sheet.paste(frame, (x + (w - frame.width) // 2, y + (h - 18 - frame.height) // 2))
        draw.text((x + 6, y + h - 18), f"{i + 1:02d}", fill="#e7d9bb")
    while min(sheet.size) >= 64:
        for quality in [83, 73, 63]:
            data = BytesIO()
            sheet.save(data, format="JPEG", quality=quality, optimize=True)
            if data.tell() <= limit:
                return data.getvalue(), sheet.size
        sheet = sheet.resize((sheet.width * 4 // 5, sheet.height * 4 // 5), Image.Resampling.LANCZOS)
    raise ValueError("Reduce the number of frames for this budget.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("frames", type=Path, nargs="+", help="Local images, in display order")
    cli.add_argument("--out", type=Path, required=True, help="New JPEG outside version control")
    cli.add_argument("--bytes", type=int, default=180000)
    args = cli.parse_args()
    if args.out.suffix.lower() not in (".jpg", ".jpeg"):
        cli.error("Choose a .jpg or .jpeg destination.")
    if args.out.exists():
        cli.error("Choose a new filename. Existing files will not be replaced.")
    try:
        data, size = preview(args.frames, args.bytes)
        with args.out.open("xb") as target:
            target.write(data)
    except (ValueError, OSError) as exc:
        cli.error(str(exc))
    print(f"{len(args.frames)} frames, {size[0]}×{size[1]}, {len(data)} bytes")
