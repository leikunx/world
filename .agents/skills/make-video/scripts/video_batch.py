"""Shared manifest and frame checks. Works in Blender's Python and plain Python."""

import hashlib
import json
import math
import re
import statistics
from collections import Counter
from pathlib import Path


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def fingerprint(settings):
    return hashlib.sha256(json.dumps(settings, sort_keys=True).encode()).hexdigest()


def write_json(path, data):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2, allow_nan=False)
        stream.write("\n")


def read_json(path):
    require(not path.is_symlink(), f"Unexpected link {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def job(path):
    info = read_json(path / "batch.json")
    require(info["version"] == fingerprint(info["settings"]), "Batch settings changed")
    return info


def indices(spec, first, last):
    """Inclusive intervals. Validate all requests before any render."""
    require(0 <= first <= last, "Expected an inclusive, non-negative interval")
    if spec is None:
        return range(first, last + 1)
    result = set()
    for item in spec.split(","):
        require(re.fullmatch(r"\d+(-\d+)?", item), f"Invalid selection {item!r}")
        pair = list(map(int, item.split("-")))
        a, b = pair[0], pair[-1]
        require(first <= a <= b <= last, f"{item} outside {first}-{last} or reversed")
        result.update(range(a, b + 1))
    return sorted(result)


def ranges(numbers):
    pairs = []
    for n in sorted(set(numbers)):
        if pairs and pairs[-1][1] == n - 1:
            pairs[-1][1] = n
        else:
            pairs.append([n, n])
    return ",".join(str(a) if a == b else f"{a}-{b}" for a, b in pairs)


def camera(settings, n):
    return next(name for start, name in reversed(settings["cameras"]) if start <= n)


def frame_dir(root, n):
    return root / "frames" / f"{n:06d}"


def receipt(root, info, n):
    folder = frame_dir(root, n)
    require(not folder.is_symlink(), f"Unexpected frame link {folder}")
    if not folder.exists():
        return None
    data = read_json(folder / "receipt.json")
    image = folder / "frame.png"
    require(
        data["frame"] == n
        and data["version"] == info["version"]
        and data["camera"] == camera(info["settings"], n)
        and math.isfinite(data["seconds"])
        and data["seconds"] > 0
        and not image.is_symlink()
        and image.is_file()
        and data["bytes"] == image.stat().st_size
        and data["sha256"] == sha(image),
        f"Check receipt and pixels for frame {n}",
    )
    return data


def inspect(root, info, numbers):
    require(not (root / "frames").is_symlink(), "Unexpected frames link")
    valid, missing, conflicts = [], [], {}
    for n in numbers:
        try:
            item = receipt(root, info, n)
        except (OSError, KeyError, TypeError, ValueError) as exc:
            conflicts[n] = str(exc)
        else:
            if item is None:
                missing.append(n)
            else:
                valid.append(item)
    return valid, missing, conflicts


def forecast(settings, valid, missing):
    """Weight by remaining frames per camera. Treat unsampled shots as uncertain."""
    if not valid:
        return {"unmeasured": len(missing)} if missing else {"remaining_seconds": 0}
    times, sizes, groups, by_camera = [], [], {}, {}
    for entry in valid:
        seconds = entry["seconds"]
        size = entry["bytes"]
        times.append(seconds)
        sizes.append(size)
        groups.setdefault(entry["camera"], []).append(seconds)
        by_camera.setdefault(entry["camera"], []).append(size)
    rates = {key: statistics.mean(values) for key, values in groups.items()}
    shots = Counter(camera(settings, n) for n in missing)

    def project(samples, fallback, stat):
        return sum(
            count * stat(samples.get(key, fallback)) for key, count in shots.items()
        )

    return {
        "camera_mean_seconds": {key: round(value, 3) for key, value in rates.items()},
        "remaining_seconds": round(project(groups, times, statistics.mean), 2),
        "remaining_seconds_at_sample_extremes": [
            round(project(groups, times, f), 2) for f in (min, max)
        ],
        "remaining_by_camera": dict(shots),
        "unsampled_cameras": sorted(set(shots) - rates.keys()),
        "slowest_sample_seconds": round(max(times), 3),
        "remaining_png_bytes_at_sample_mean": math.ceil(
            project(by_camera, sizes, statistics.mean)
        ),
    }
