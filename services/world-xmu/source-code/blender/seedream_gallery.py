"""Verify the original files, then rebuild the local file:// gallery without a server."""

import argparse
import hashlib
import html
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import quote

from PIL import Image
from seedream_labels import expanded, view_id, verify_captions

SERVICE = Path(__file__).resolve().parents[2]
ARCHIVE = SERVICE / "not-code/建模/即梦原图"
HISTORICAL = SERVICE / "data/survey/seedream"


def check_files(data):
    hashes, ids, files = set(), set(), set()
    for row in data["images"]:
        name = row["file"]
        source = ARCHIVE / name
        path = source.resolve(strict=True)
        if not (path.is_relative_to(ARCHIVE / "原图") or path.parent == HISTORICAL):
            raise ValueError(f"Invalid original path {name}")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if row["id"] in ids or digest in hashes:
            raise ValueError(f"Duplicate ID or content for {name}")
        if digest != row["sha256"] or path.stat().st_size != row["bytes"]:
            raise ValueError(f"Changed original {name}")
        if hashlib.sha256(row["prompt"].encode()).hexdigest() != row["promptSha256"]:
            raise ValueError(f"Prompt mismatch for {name}")
        with Image.open(path) as image:
            image.load()
            if (
                image.format != "PNG"
                or list(image.size) != row["pixels"]
                or not image.info.get("xmp")
            ):
                raise ValueError(f"Check dimensions, format or original metadata for {name}")
        hashes.add(digest)
        ids.add(row["id"])
        files.add(path)
    expected = set(HISTORICAL.glob("*.png")) | set((ARCHIVE / "原图").rglob("*.png"))
    if files != expected or not ids.isdisjoint(data["noImage"]["ids"]):
        raise ValueError("Check the inventory and submissions without output")


def card(row, model, record):
    path = quote(row["file"])
    width, height = row["pixels"]
    preview = quote(view_id(row)) if record else path
    pw, ph = (1920, 1200) if record else (width, height)
    caption = html.escape(f"{row['place']} · {row['name']}")
    return f"""<article data-group="{html.escape(row["group"])}" id="{html.escape(row["id"])}">
<a href="{preview}" class="open" title="放大查看 {caption}"><img width="{pw}" height="{ph}" src="{preview}" alt="{caption}" loading="lazy"></a>
<div class="caption"><small>{html.escape(row["group"])}　/　{html.escape(row["id"])}</small><span>{html.escape(row["date"])}</span></div>
<h2>{html.escape(row["place"])}<b>{html.escape(row["name"])}</b></h2><p>{html.escape(row["notes"])}</p>
{expanded(row,record)}
<footer><details><summary>提示词与文件信息</summary>
<pre>{html.escape(row["prompt"])}</pre>
<dl><dt>画幅</dt><dd>{html.escape(model)} · {width} × {height}</dd><dt>原件</dt><dd>{html.escape(row["file"])} · {row["bytes"]:,} 字节</dd><dt>SHA-256</dt><dd><code>{row["sha256"]}</code></dd></dl></details><a class="original" href="{path}" target="_blank" rel="noopener">打开原图 ↗</a></footer></article>"""


def render(data, panels):
    rows = data["images"]
    counts = Counter(row["group"] for row in rows)
    buttons = "".join(
        f'<button aria-pressed="false" data-cat="{html.escape(k)}">{html.escape(k)} <small>{n}</small></button>'
        for k, n in reversed(counts.items())
    )
    sizes = {tuple(row["pixels"]) for row in rows}
    values = {
        "model": html.escape(data["model"]),
        "dimensions": " / ".join(f"{w} × {h}" for w, h in sorted(sizes)),
        "count": str(len(rows)),
        "size": f"{sum(row['bytes'] for row in rows) / 1e6:.1f} MB",
        "buttons": buttons,
        "cards": "\n".join(
            card(row, data["model"], panels.get(row["id"])) for row in reversed(rows)
        ),
        "absences": html.escape("、".join(data["noImage"]["ids"])),
    }
    template = Path(__file__).with_suffix(".html.in").read_text(encoding="utf8")
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", lambda match: values[match[1]], template)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify the existing gallery without writing files",
    )
    parser.add_argument("--font", help="Regenerate labelled WebP copies with this CJK font file")
    args = parser.parse_args()
    if args.check and args.font:
        parser.error("--check is read-only")
    data = json.loads((ARCHIVE / "index.json").read_bytes())
    check_files(data)
    panels = verify_captions(ARCHIVE, data["images"], args.font)
    sums = "".join(f"{row['sha256']}  {row['file']}\n" for row in data["images"])
    for name, text in [("SHA256SUMS", sums), ("index.html", render(data, panels))]:
        dest = ARCHIVE / name
        if args.check:
            if dest.read_text(encoding="utf8") != text:
                raise ValueError(f"Regenerate {dest}")
        else:
            tmp = dest.with_suffix(".tmp")
            tmp.write_text(text, encoding="utf8")
            tmp.replace(dest)
    print(f"{len(data['images'])} original files verified")
