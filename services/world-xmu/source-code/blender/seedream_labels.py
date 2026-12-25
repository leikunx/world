"""Reading copies of reviewed plates. Crop boxes are hand-checked original pixels.

The marked PNG is never written. Views are not inferred from a five-cell grid:
several sheets actually contain missing, extra or duplicate directions.
"""

import hashlib
import html
import json
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageDraw, ImageFont


# Each row gives the horizontal weights and panel indices for that row.
# A few plates need a tall plan in the third column, or long strips plus ends.
def rectangles(kind):
    if kind == "long":
        for n in range(3):
            yield (0, 1, 4)[n], (0, n * 400, 1410, 400)
        for n in range(2):
            yield n + 2, (1410, n * 600, 510, 600)
        return
    if kind == "plan":
        for n in range(4):
            yield n, (n % 2 * 695, n // 2 * 600, 695, 600)
        yield 4, (1390, 0, 530, 1200)
        return
    arrangement = {
        "tower": [[384] * 5],
        "six": [[640] * 3, [640] * 3],
        "four": [[1920], [485, 485, 950]],
        "grid": [[960, 960], [480, 480, 960]],
    }[kind]
    h = 1200 // len(arrangement)
    idx = 0
    for y, row in enumerate(arrangement):
        x = 0
        for w in row:
            yield idx, (x, y * h, w, h)
            idx += 1
            x += w


def view_id(row):
    return "方位图板/" + row["id"] + ".webp"


def sheet(path, src, record, font):
    canvas = Image.new("RGB", (1920, 1200), "#edf1ef")
    draw = ImageDraw.Draw(canvas)
    for i, (x, y, w, h) in rectangles(record["layout"]):
        cell = record["panels"][i]
        box = cell["box"]
        picture = src.crop(tuple(box)).convert("RGB")
        picture.thumbnail((w - 36, h - 96), Image.Resampling.LANCZOS)
        draw.rounded_rectangle((x + 6, y + 6, x + w - 7, y + h - 7), radius=12, fill="#ffffff")
        canvas.paste(picture, (x + (w - picture.width) // 2, y + (h - picture.height - 58) // 2))
        label = cell["label"]
        if draw.textlength(label, font=font) > w - 24:
            raise ValueError("Caption too long " + label)
        caution = any(s in label for s in ("待核", "混", "斜", "重复", "误", "透视", "缺", "多出"))
        draw.text(
            (x + w // 2, y + h - 46),
            label,
            anchor="mm",
            font=font,
            fill="#8e481e" if caution else "#174b4a",
        )
    canvas.save(path, format="WEBP", quality=93, method=5)


def verify_captions(archive: Path, rows, face=None):
    base = archive / "方位图板"
    panels = json.loads((base / "views.json").read_bytes())
    if set(panels) != {r["id"] for r in rows if r["group"] != "早期地标"}:
        raise ValueError("Each five-view plate needs its own reviewed direction captions")
    font = ImageFont.truetype(face, 33) if face else None
    checks = {}
    for r in rows:
        if r["id"] not in panels:
            continue
        record = panels[r["id"]]
        if r["sha256"] != record["source"] or len(list(rectangles(record["layout"]))) != len(
            record["panels"]
        ):
            raise ValueError(f"Review {r['id']} before reusing its directions")
        for c in record["panels"]:
            x, y, right, bottom = c["box"]
            if not (
                0 <= x < right <= r["pixels"][0]
                and 0 <= y < bottom <= r["pixels"][1]
                and c["label"].strip()
            ):
                raise ValueError(f"Invalid crop or caption {r['id']}")
        path = archive / view_id(r)
        if font:
            with Image.open(archive / r["file"]) as src:
                sheet(path, src, record, font)
        with Image.open(path) as result:
            result.load()
            if result.size != (1920, 1200) or result.format != "WEBP":
                raise ValueError("Unexpected reading copy dimensions")
            for _, (x, y, w, h) in rectangles(record["layout"]):
                ink = result.crop((x + 24, y + h - 69, x + w - 24, y + h - 18)).convert("L")
                if ink.getextrema()[0] > 160:
                    raise ValueError("Empty label " + str(path))
        checks[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
    checks["views.json"] = hashlib.sha256((base / "views.json").read_bytes()).hexdigest()
    sums = "".join(d + "  " + name + "\n" for name, d in sorted(checks.items()))
    if font:
        (base / "SHA256SUMS").write_text(sums, encoding="utf-8")
    if (base / "SHA256SUMS").read_text(encoding="utf-8") != sums:
        raise ValueError(
            "Reading copy checksums changed. Review crops and regenerate with --font."
        )
    return panels


def expanded(row, record):
    # Accessible view-by-view inspection fits even a narrow phone. The
    # embedded references point to the untouched local PNG and work offline.
    if not record:
        return ""
    w, h = row["pixels"]
    views = []
    for panel in record["panels"]:
        x, y, right, bottom = panel["box"]
        label = html.escape(panel["label"])
        width, height = right - x, bottom - y
        views.append(
            f"""<figure><svg role="img" aria-label="{label}" viewBox="{x} {y} {width} {height}" width="{width}" height="{height}"><image href="{quote(row['file'])}" width="{w}" height="{h}"/></svg><figcaption>{label}</figcaption></figure>"""
        )
    return f"""<details class="directions"><summary>逐幅查看方位</summary>{''.join(views)}
    <a href="{quote(view_id(row))}" download>下载方位图板</a></details>"""
