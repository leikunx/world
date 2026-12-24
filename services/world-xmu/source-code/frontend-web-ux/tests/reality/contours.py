"""Independent structural diagnostic. Only the orthographic images are scored here."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageFilter, ImageOps


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def edges(image):
    # Moderate blur rejects isolated texture noise. No orientation-specific mask.
    gray = np.array(
        image.convert("L").filter(ImageFilter.GaussianBlur(1.0)), dtype=np.int16
    )
    delta = np.maximum(
        np.abs(gray[1:-1, 2:] - gray[1:-1, :-2]),
        np.abs(gray[2:, 1:-1] - gray[:-2, 1:-1]),
    )
    return Image.fromarray(np.pad((delta >= 16).astype(np.uint8) * 255, 1))


def overlap(a, b):
    # L-infinity distance (3 px). Include every edge, not just matching regions.
    missing = ImageChops.subtract(a, b.filter(ImageFilter.MaxFilter(7)))
    total = a.histogram()[255]
    return total, total - missing.histogram()[255], missing


def compare(first, second, out=None):
    with Image.open(first) as source, Image.open(second) as shot:
        assert source.size == shot.size
        a, b = edges(source), edges(shot)
        n, m, removed = overlap(a, b)
        q, r, added = overlap(b, a)
        recall = m / n if n else None
        precision = r / q if q else None
        f1 = 2 * m * r / (n * r + q * m) if m and r else 0
        if out is not None:
            # Overlay disjoint source and observed edges in red and cyan.
            visual = ImageOps.colorize(shot.convert("L"), "#131924", "#565e65")
            visual.paste("#ff6451", mask=removed)
            visual.paste("#44f9fb", mask=added)
            visual.thumbnail((640, 480))
            visual.save(out, quality=85)
        return {
            "reference": n,
            "live": q,
            "recall": recall,
            "precision": precision,
            "f1": f1,
        }


def reference_files(source, plan):
    """Read frozen per-view images in the dataset, or a separate raw Blender output."""
    if (source / "索引.json").exists():
        files = {}
        for place in read(source / "索引.json")["地点"]:
            for view in (source / place["目录"] / "02-标准视图").iterdir():
                ref = view / "Blender参考图.webp"
                if not ref.is_file():
                    continue
                key = read(view / "相机参数.json")["机位键"]
                recorded = read(view / "特征描述.json")["参考图"][0]
                if key in files or recorded["摘要"] != digest(ref):
                    raise ValueError(f"Duplicate or changed model view {key}")
                files[key] = ref
        return files
    files = {}
    for row in plan:
        key = row["code"]
        ref = source / (key + ".webp")
        if read(ref.with_suffix(".json"))["sha256"] != digest(ref):
            raise ValueError(f"Changed Blender output {key}")
        files[key] = ref
    return files


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("plan", type=Path)
    parser.add_argument("references", type=Path)
    parser.add_argument("capture", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    plan = read(args.plan)
    files = reference_files(args.references, plan)
    cap = args.capture
    run_info = read(cap / "run.json")
    assert run_info["live"]["sha256"] == digest(cap / "live.png")
    first = run_info["live"]["code"]
    assert digest(cap / (first + ".png")) == run_info["live"]["sha256"]
    output = args.output
    output.mkdir(exist_ok=True)
    rows = []
    for view in plan:
        name = view["code"]
        meta = cap / (name + ".json")
        if not meta.exists():
            continue
        frame = read(meta)
        reference = files[name]
        measured = cap / (name + ".png")
        assert frame["revision"] == run_info["revision"] and frame["code"] == name
        assert digest(measured) == frame["sha256"]
        result = output / (name + ".json")
        if result.exists():
            row = read(result)
            assert row["image"] == frame["sha256"] and row["source"] == digest(
                reference
            )
        else:
            row = {"code": name, "image": frame["sha256"], "source": digest(reference)}
            row.update(compare(reference, measured, output / (name + ".webp")))
            result.write_text(json.dumps(row) + "\n")
        rows.append(row)
    print("Measured", len(rows), "of", len(plan), "views")
    if (cap / "complete.json").is_file():
        receipt = read(cap / "complete.json")
        assert not receipt["issues"] and receipt["revision"] == run_info["revision"]
        assert receipt["count"] == len(rows)
        (output / "summary.json").write_text(
            json.dumps({"revision": receipt["revision"], "results": rows}) + "\n"
        )


if __name__ == "__main__":
    run()
