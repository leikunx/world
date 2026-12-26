"""Archive an existing Arts model build without running Blender or Bun."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import struct


COLLECTIONS = {
    "074": "074 艺术学院",
    "west": "西院与艺术广场",
    "school": "教学楼群与天台",
    "sea": "临海音乐厅与咖啡厅",
}
DIRECTIONS = {
    "front": "正面图",
    "back": "背面图",
    "left": "左侧图",
    "right": "右侧图",
    "top": "俯视图",
}
DESIGN_IDS = ("413", "416", "418", "426")


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def file_record(path):
    digest = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return {"bytes": path.stat().st_size, "sha256": digest.hexdigest()}


def png_size(path):
    with path.open("rb") as stream:
        header = stream.read(24)
    if len(header) != 24 or header[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR":
        raise ValueError(f"Invalid PNG header: {path.name}")
    return struct.unpack(">II", header[16:])


def inspect_group(folder, stage, collection):
    data = read_json(folder / "views.json")
    blend = f"arts-{stage}.blend"
    if data["source"] not in (blend, f"../{blend}") or data["collection"] != collection:
        raise ValueError(f"Wrong source or collection in {folder.name}/views.json")
    size = data["size"]
    if not isinstance(size, int) or size <= 0 or set(data["views"]) != set(DIRECTIONS):
        raise ValueError(f"Incomplete camera data in {folder.name}/views.json")

    metadata = {key: data[key] for key in (
        "collection", "frame", "yaw", "center", "size", "ortho_scale", "metres_per_unit",
    )}
    views = {}
    images = []
    for direction, label in DIRECTIONS.items():
        view = data["views"][direction]
        raw = f"{direction}.png"
        labelled = f"labelled/{raw}"
        caption = view["caption_height"]
        if view["label"] != label or view["labelled"] != labelled or caption <= 0:
            raise ValueError(f"Incorrect caption in {folder.name}/{direction}")
        if png_size(folder / raw) != (size, size) or png_size(folder / labelled) != (size, size + caption):
            raise ValueError(f"Unexpected dimensions in {folder.name}/{direction}")
        views[direction] = {key: view[key] for key in ("position", "up", "label", "labelled", "caption_height")}
        views[direction]["image"] = raw
        images.extend((raw, labelled))

    html = (folder / "views.html").read_text(encoding="utf-8")
    links = re.findall(r'\b(?:href|src)="([^"]+)"', html)
    if sorted(links) != sorted(images):
        raise ValueError(f"Unexpected image links in {folder.name}/views.html")
    return {"source": f"../{blend}", **metadata, "views": views}, images


def inspect_export(model):
    exported = read_json(model / "exports.json")["arts"]
    glb = model / "arts.glb"
    actual = file_record(glb)
    if actual != {key: exported[key] for key in actual}:
        raise ValueError("arts.glb disagrees with exports.json")
    with glb.open("rb") as stream:
        header = stream.read(12)
    if len(header) != 12 or struct.unpack("<4sII", header) != (b"glTF", 2, actual["bytes"]):
        raise ValueError("Invalid GLB header")
    return {"file": "arts.glb", **{key: exported[key] for key in (
        "sha256", "bytes", "objects", "names", "bounds", "triangles",
    )}}


def read_design(references, prompt_file):
    selected = {}
    for item in read_json(prompt_file):
        place = item["id"]
        if place not in DESIGN_IDS:
            continue
        if place in selected or not item["prompt"].strip():
            raise ValueError(f"Missing or duplicate prompt for {place}")
        selected[place] = {key: item[key] for key in ("id", "name", "orientation", "prompt")}
    if set(selected) != set(DESIGN_IDS):
        raise ValueError("Expected prompts for 413, 416, 418 and 426")

    images = []
    for place in DESIGN_IDS:
        name = f"{place}.webp"
        path = references / name
        with path.open("rb") as stream:
            header = stream.read(30)
        if len(header) != 30 or header[:4] != b"RIFF" or header[8:16] != b"WEBPVP8X":
            raise ValueError(f"Expected original extended WebP: {name}")
        pixels = [1 + int.from_bytes(header[i:i + 3], "little") for i in (24, 27)]
        images.append({**selected[place], "file": name, "pixels": pixels, **file_record(path)})
    return {
        "provider": "即梦 AI",
        "model": "Seedream 5.5",
        "method": {"input": "纯文字", "aspect_ratio": "21:9", "quality": "1.5K"},
        "level": "D",
        "scope": "设计参考。方向、尺寸和图板完整性待逐格复核。",
        "rights": "本地参考。对外分发许可另核。",
        "images": images,
    }


def copy_design(destination, references, design):
    directory = destination / "reference-D"
    directory.mkdir()
    for item in design["images"]:
        name = item["file"]
        shutil.copyfile(references / name, directory / name)
        if file_record(directory / name) != {"bytes": item["bytes"], "sha256": item["sha256"]}:
            raise ValueError(f"Design reference changed while copying: {name}")
    write_json(directory / "prompts.json", design)


def compact_views(source, target, metadata):
    # Keep one captioned preview per camera in the repository. Preserve the
    # full-resolution, lossless alignment plates in the separate build folder.
    from PIL import Image
    html = (source / "views.html").read_text(encoding="utf-8")
    for direction, view in metadata["views"].items():
        preview = f"{direction}.webp"
        with Image.open(source / view["labelled"]) as picture:
            picture.save(target / preview, format="WEBP", quality=94, method=4)
        with Image.open(target / preview) as saved:
            if saved.size != (metadata["size"], metadata["size"] + view["caption_height"]):
                raise ValueError(f"Incorrect dimensions for {preview}")
        html = html.replace(f'href="{view["labelled"]}"', f'href="{preview}"')
        html = html.replace(f'src="{view["image"]}"', f'src="{preview}"')
        view["image"] = view["labelled"] = preview
    # The downloaded image has its own caption. Use a screen-sized text
    # caption on small displays, where the built-in one scales down.
    html = html.replace("</style>", """
figure a{display:block;overflow:hidden;aspect-ratio:1}
img{max-height:none}
</style>""")
    (target / "views.html").write_text(html, encoding="utf-8")


def pack(args):
    model = args.model_dir
    destination = args.output
    groups = {}
    pairs = {}
    for code, collection in COLLECTIONS.items():
        names = [f"{stage}-{code}" for stage in ("white", "detail")]
        for stage, name in zip(("white", "detail"), names):
            groups[name] = inspect_group(model / name, stage, collection)
        white, detail = ({k: v for k, v in groups[name][0].items() if k != "source"} for name in names)
        if white != detail:
            raise ValueError(f"White and detail projections use different cameras: {collection}")
        pairs[code] = {"collection": collection, "white": f"{names[0]}/views.json", "detail": f"{names[1]}/views.json"}

    export = inspect_export(model)
    design = read_design(args.design_dir, args.prompts) if args.design_dir else None
    originals = ["arts-white.blend", "arts-detail.blend", "arts.glb"]
    receipts = {name: file_record(model / name) for name in originals}
    if any(receipt["bytes"] <= 0 for receipt in receipts.values()):
        raise ValueError("Source blend or GLB is empty")

    destination.mkdir(exist_ok=False)
    try:
        if args.readme:
            shutil.copyfile(args.readme, destination / "README.md")
        for name in originals:
            shutil.copyfile(model / name, destination / name)
            if file_record(destination / name) != receipts[name]:
                raise ValueError(f"Source changed while copying: {name}")
        write_json(destination / "exports.json", {"arts": export})
        for name, (metadata, images) in groups.items():
            target = destination / name
            target.mkdir()
            if args.compact:
                compact_views(model / name, target, metadata)
            else:
                (target / "labelled").mkdir()
                for path in [*images, "views.html"]:
                    shutil.copyfile(model / name / path, target / path)
            write_json(target / "views.json", metadata)
        if design is not None:
            copy_design(destination, args.design_dir, design)
        files = {
            path.relative_to(destination).as_posix(): file_record(path)
            for path in sorted(destination.rglob("*"))
            if path.is_file() and "reference-D" not in path.relative_to(destination).parts
        }
        write_json(destination / "manifest.json", {
            "place": "074 艺术学院",
            "projection_level": "C",
            "models": {"white": originals[0], "detail": originals[1], "glb": originals[2]},
            "projection_pairs": pairs,
            "files": files,
        })
    except BaseException:
        shutil.rmtree(destination)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True, help="A new archive directory")
    parser.add_argument("--readme", type=Path)
    parser.add_argument("--compact", action="store_true",
                        help="Store one captioned WebP per camera (requires Pillow)")
    parser.add_argument("--design-dir", type=Path, help="Optional directory holding the four original WebPs")
    parser.add_argument("--prompts", type=Path, help="Prompt source JSON for the optional design archive")
    args = parser.parse_args()
    if (args.design_dir is None) != (args.prompts is None):
        parser.error("--design-dir and --prompts must be supplied together")
    pack(args)
    print(f"Archived 20 white and 20 detail projections in {args.output}")


if __name__ == "__main__":
    main()
