#!/usr/bin/env python3
"""Install a verified, workstation-built Mingde release without touching other sites."""
import base64
import importlib.util
import json
import os
import re
import subprocess
import sys
import tarfile
import tempfile
import zlib
from datetime import datetime, timezone
from pathlib import Path

# Both files are sent together in the private, root-owned transfer directory.
# Loading the exact sibling keeps the CLI usable with python3 -I -B.
spec = importlib.util.spec_from_file_location("release", Path(__file__).with_name("receive-release.py"))
core = importlib.util.module_from_spec(spec)
spec.loader.exec_module(core)
require, CLIENT = core.require, core.CLIENT
ROOT, LOCK = core.ROOT, core.LOCK
SERVICE = "world-changsha-mingde"
HOST = SERVICE + ".leikunx.com"
ORIGIN = "https://" + HOST + "/"
SCRIPT = "activate-mingde.sh"
REQUIRED = {
    "release/package.json", "release/version.json", "release/source-code/backend-service/index.ts",
    "deploy/" + SCRIPT, "deploy/reload-mingde.sh", "deploy/" + HOST, "deploy/" + SERVICE + ".service",
    *(CLIENT + name for name in ("index.html", "white.html", "favicon.svg", "robots.txt", "sitemap.xml",
                                 "map-data.json")),
}
ASSET = re.compile(
    CLIENT + r"assets/([\w-]+)-([\w-]{8})\.(js|css|glb|bin)(?:\.gz|\.br)?", re.ASCII
)
MODELS = {"mingde", "architecture", "lakeside", "sports"}
CHARACTERS = {"egret", "lanyu", "egret-lite", "lanyu-lite"}
DRAWINGS = {kind + place for place in ("gate", "clock", "library", "gym") for kind in ("", "ortho-")}


def allowed(name):
    return name in (core.MANIFEST, core.REUSE) or name in REQUIRED or ASSET.fullmatch(name) is not None


def validate_resources(stage, digests):
    # The workstation already checked source reconstruction and compression.
    # Reuse the receiver's hashes and read only GLB, Zstandard and RIFF headers.
    models = MODELS.copy()
    chunks = {name: {} for name in DRAWINGS | CHARACTERS | {"changfeng", "gallery-cast"}}
    for name in digests:
        if not name.startswith(CLIENT + "assets/"):
            continue
        base = re.sub(r"\.(br|gz)$", "", name)
        require({base, base + ".br", base + ".gz"} <= digests.keys(), "Missing encoding: " + base)
        if not name.endswith((".glb", ".bin")):
            continue
        stem, tag, extension = ASSET.fullmatch(name).groups()
        digest = base64.urlsafe_b64encode(bytes.fromhex(digests[name])).decode("ascii")
        path = stage / name
        size = path.stat().st_size
        require(digest.startswith(tag) and size <= 96_000, "Incorrect resource part: " + name)
        if extension == "glb":
            with path.open("rb") as source:
                header = source.read(12)
            require(stem in models and header == b"glTF\x02\x00\x00\x00" + size.to_bytes(4, "little"),
                    "Unexpected Sculta model: " + name)
            models.remove(stem)
        else:
            item, _, index = stem.rpartition("-")
            require(item in chunks and re.fullmatch(r"0|[1-9][0-9]*", index)
                    and int(index) not in chunks[item], "Unexpected resource part: " + name)
            chunks[item][int(index)] = (path, size)
    require(not models, "Incomplete Sculta models")
    for item, parts in chunks.items():
        require(len(parts) >= 2 and sorted(parts) == list(range(len(parts)))
                and all(parts[i][1] == 96_000 for i in range(len(parts) - 1)),
                "Incomplete resource: " + item)
        with parts[0][0].open("rb") as source:
            header = source.read(12)
        size = sum(part[1] for part in parts.values())
        if item == "changfeng":
            # Only the workstation expands geometry. The two network parts
            # must be one frame declaring the size of the original Blender GLB.
            require(len(parts) == 2 and header[:9] == b"\x28\xb5\x2f\xfd\xa0" + (1_959_000).to_bytes(4, "little"),
                    "Incorrect Changfeng Zstandard frame")
        elif item == "gallery-cast":
            require(header == b"glTF\x02\x00\x00\x00" + size.to_bytes(4, "little"),
                    "Incorrect gallery GLB header or length")
            html = (stage / CLIENT / "index.html").read_text(encoding="utf-8")
            plan = re.search(r"const photos = (\{[^<]+?\});", html)
            require(plan, "Missing gallery preload plan")
            cast = json.loads(plan.group(1)).get("cast")
            require(isinstance(cast, list) and all(isinstance(ref, str) for ref in cast)
                    and [ref for ref in cast if ref.endswith(".bin")] ==
                    ["assets/" + parts[i][0].name for i in range(len(parts))],
                    "Incorrect gallery part order")
        elif item in CHARACTERS:
            require(header == b"glTF\x02\x00\x00\x00" + size.to_bytes(4, "little"),
                    "Incorrect character GLB length: " + item)
        else:
            require(header == b"RIFF" + (size - 8).to_bytes(4, "little") + b"WEBP",
                    "Incorrect WebP length: " + item)


def validate(stage, digests, revision, epoch):
    names = digests.keys()
    require(REQUIRED <= names, "Incomplete Mingde release")
    version = json.loads((stage / "release/version.json").read_bytes())
    require(isinstance(version, dict), "Unexpected version metadata")
    link = version.get("githubLink")
    require(link in ("", "https://github.com/leikunx/world/commit/" + revision) and version == {
        "version": revision[:12],
        "commitId": revision,
        "githubLink": link,
        "buildTime": datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "timestampSource": "git-commit",
    }, "Unexpected version metadata")
    require(json.loads((stage / "release/package.json").read_bytes())["name"] == SERVICE,
            "Wrong service")
    client = stage / CLIENT
    survey = json.loads((client / "map-data.json").read_bytes(), parse_constant=core.invalid_number)
    require(isinstance(survey, dict) and survey.get("attribution") == "© OpenStreetMap contributors"
            and survey.get("license") == "https://opendatacommons.org/licenses/odbl/1-0/"
            and all(isinstance(survey.get(key), dict) and survey[key].get("ways")
                    for key in ("coordinates", "projected")),
            "Missing map data or attribution")
    html = (client / "index.html").read_text(encoding="utf-8")
    require(f'<link rel="canonical" href="{ORIGIN}"' in html
            and ORIGIN in (client / "sitemap.xml").read_text(encoding="utf-8")
            and ORIGIN + "sitemap.xml" in (client / "robots.txt").read_text(encoding="utf-8"),
            "Wrong production origin or entry")
    for page, entry in ((html, "walk"), ((client / "white.html").read_text(encoding="utf-8"), "white")):
        require("长沙市明德中学" in page
                and re.search(r'<script\s[^>]*src="/assets/' + entry + r'-[\w-]{8}\.js"', page),
                "Wrong campus entry: " + entry)
        for ref in re.findall(r"""(?:src|href)=["']/([^"'?#]+)["']""", page):
            require(CLIENT + ref in names, "Missing asset: " + ref)
    validate_resources(stage, digests)


def unpack(archive, stage, revision, old=None):
    return core.unpack(archive, stage, revision, old, accepts=allowed, check=validate)


def receive(path, checksum, revision, expected):
    require(path.is_absolute(), "Expected an absolute archive path")
    require(re.fullmatch("[a-f0-9]{64}", checksum), "Expected a SHA-256")
    require(re.fullmatch("[a-f0-9]{40}", revision) and
            (expected == "none" or re.fullmatch("[a-f0-9]{40}", expected)), "Expected full commit IDs")
    require(revision != expected, "Target is already current")
    releases = ROOT / "releases" / SERVICE
    current = ROOT / "services" / SERVICE
    controls = releases / ".deploy"
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    with os.fdopen(fd, "r+b"):
        core.trusted(LOCK)
        import fcntl
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        core.trusted(current.parent, directory=True)
        core.trusted(releases.parent, directory=True)
        old = None
        if expected == "none":
            require(not os.path.lexists(current), "A release already exists")
            releases.mkdir(mode=0o755, exist_ok=True)
        else:
            old = releases / expected
            require(current.is_symlink() and os.readlink(current) == str(old), "Unexpected live release")
            core.trusted(old, directory=True)
            core.trusted(old / "version.json")
            require(json.loads((old / "version.json").read_bytes())["commitId"] == expected,
                    "Unexpected current version")
        core.trusted(releases, directory=True)
        require(releases.stat().st_mode & 0o001, "Release directory must allow traversal")
        with tempfile.TemporaryDirectory(dir=releases, prefix=".receive-") as work:
            stage = Path(work)
            with tempfile.TemporaryFile(dir=stage) as archive:
                core.snapshot(path, checksum, archive)
                digests = unpack(archive, stage, revision, old)
            controls.mkdir(mode=0o700, exist_ok=True)
            core.trusted(controls, directory=True)
            script = core.publish(stage, releases, controls, revision, checksum, digests, script=SCRIPT)
        subprocess.run(
            ["/bin/bash", str(script), revision, expected, str(fd)], pass_fds=(fd,), check=True,
            cwd="/", env={"LC_ALL": "C", "PATH": "/usr/sbin:/usr/bin:/sbin:/bin"},
        )


if __name__ == "__main__":
    if len(sys.argv) != 5 or os.geteuid() != 0:
        sys.exit("Run as root: receive-mingde.py /path/archive.tar.gz sha256 commit expected-current|none")
    os.umask(0o022)
    try:
        receive(Path(sys.argv[1]), *sys.argv[2:])
    except (OSError, ValueError, KeyError, TypeError, EOFError, zlib.error, tarfile.TarError,
            subprocess.CalledProcessError) as error:
        sys.exit(f"Mingde release rejected: {error}")
