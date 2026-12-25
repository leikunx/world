"""Offline Mingde receiver tests. Only a temporary fake installation is used."""
import base64
import fcntl
import hashlib
import importlib.util
import io
import json
import os
import tarfile
import tempfile
import unittest
from pathlib import Path

script = Path(__file__).resolve().parents[1] / "receive-mingde.py"
spec = importlib.util.spec_from_file_location("receiver", script)
rx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rx)

FIRST, SECOND = "1" * 40, "2" * 40
ENTRY = "assets/walk-ABCDEFGH.js"
WHITE = "assets/white-ABCDEFGH.js"
CLIENT = rx.CLIENT


def digest(data):
    return hashlib.sha256(data).hexdigest()


def payload(revision=FIRST, github=""):
    files = {entry: b"fixture" for entry in rx.REQUIRED}
    files["release/version.json"] = json.dumps({
        "commitId": revision, "version": revision[:12],
        "githubLink": github,
        "timestampSource": "git-commit", "buildTime": "2027-01-15T08:00:00Z",
    }).encode()
    files["release/package.json"] = json.dumps({"name": rx.SERVICE}).encode()
    files[CLIENT + "index.html"] = (
        f'<title>长沙市明德中学</title><link rel="canonical" href="{rx.ORIGIN}"><script src="/{ENTRY}"></script>'
    ).encode()
    files[CLIENT + "white.html"] = (
        f'<title>长沙市明德中学</title><script src="/{WHITE}"></script>'
    ).encode()
    files[CLIENT + "sitemap.xml"] = rx.ORIGIN.encode()
    files[CLIENT + "robots.txt"] = (rx.ORIGIN + "sitemap.xml").encode()
    files[CLIENT + "map-data.json"] = json.dumps({
        "attribution": "© OpenStreetMap contributors",
        "license": "https://opendatacommons.org/licenses/odbl/1-0/",
        "coordinates": {"ways": {"1": {}}}, "projected": {"ways": {"1": {}}},
    }).encode()
    files[CLIENT + ENTRY] = b"export {}"
    files[CLIENT + WHITE] = b"export { }"

    def add(stem, data, extension):
        tag = base64.urlsafe_b64encode(hashlib.sha256(data).digest())[:8].decode()
        name = f"assets/{stem}-{tag}.{extension}"
        files[CLIENT + name] = data
        return name

    for stem in ("architecture", "mingde", "lakeside", "sports"):
        add(stem, b"glTF\x02\x00\x00\x00" + (12 + len(stem)).to_bytes(4, "little") + stem.encode(), "glb")
    for name in ("egret", "lanyu", "egret-lite", "lanyu-lite"):
        data = b"glTF\x02\x00\x00\x00" + (96_008).to_bytes(4, "little") + name.encode().ljust(95_996, b"0")
        add(name + "-0", data[:96_000], "bin")
        add(name + "-1", data[96_000:], "bin")
    gallery = b"glTF\x02\x00\x00\x00" + (288_012).to_bytes(4, "little")
    gallery = gallery.ljust(96_000, b"0") + b"1" * 96_000 + b"2" * 96_000 + b"3" * 12
    cast = [add(f"gallery-cast-{i}", gallery[i * 96_000:(i + 1) * 96_000], "bin") for i in range(4)]
    files[CLIENT + "index.html"] += b"<script>const photos = " + json.dumps({"cast": cast}).encode() + b";</script>"
    frame = b"\x28\xb5\x2f\xfd\xa0" + (1_959_000).to_bytes(4, "little")
    add("changfeng-0", frame.ljust(96_000, b"0"), "bin")
    add("changfeng-1", b"1" * 75_317, "bin")
    for stem in ("clock", "gate", "gym", "library"):
        for name in (stem, "ortho-" + stem):
            data = b"RIFF" + (96_000).to_bytes(4, "little") + b"WEBP" + name.encode().ljust(95_996, b"0")
            add(name + "-0", data[:96_000], "bin")
            add(name + "-1", data[96_000:], "bin")
    for path in list(files):
        if path.endswith((".bin", ".glb", ".js")):
            files[path + ".gz"] = files[path + ".br"] = b"sidecar"
    # Check that the lock survives exec and the receiver passes the two pins.
    files["deploy/" + rx.SCRIPT] = b'''#!/bin/bash
set -eu
python3 -I -B - "$3" <<'PY'
import fcntl, os, sys
fd = int(sys.argv[1])
assert os.fstat(fd).st_size == 0
fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
PY
printf '%s %s' "$1" "$2" > "$(dirname "$0")/../../receipt"
'''
    return files


def archive(files, reuse=()):
    data = dict(files)
    if reuse:
        data["REUSE"] = ("\n".join(sorted(reuse)) + "\n").encode()
    data["SHA256SUMS"] = rx.core.manifest({k: digest(v) for k, v in data.items()})
    out = io.BytesIO()
    with tarfile.open(mode="w:gz", fileobj=out, format=tarfile.USTAR_FORMAT) as tar:
        for name, value in data.items():
            if name in reuse:
                continue
            item = tarfile.TarInfo(name)
            item.size, item.mtime = len(value), 1_800_000_000
            tar.addfile(item, io.BytesIO(value))
    return out.getvalue()


class Receiver(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.umask, os.umask(0o022))
        base = Path(tmp.name).resolve()
        rx.ROOT, rx.LOCK = base / "root", base / "lock"
        for name in ("releases", "services"):
            (rx.ROOT / name).mkdir(parents=True)
        self.current = rx.ROOT / "services" / rx.SERVICE
        self.releases = rx.ROOT / "releases" / rx.SERVICE
        self.upload = base / "upload.tar.gz"

    def deliver(self, blob, revision=FIRST, expected="none"):
        self.upload.write_bytes(blob)
        rx.receive(self.upload, digest(blob), revision, expected)

    def test_first_install_immutable_replay_and_upgrade(self):
        first = archive(payload())
        self.deliver(first)
        receipt = self.releases / "receipt"
        self.assertEqual(receipt.read_text(), FIRST + " none")
        self.assertEqual((self.releases / ".deploy" / FIRST / "archive.sha256").read_text(),
                         digest(first) + "\n")
        self.deliver(first)
        modified = payload()
        modified["release/source-code/backend-service/index.ts"] = b"different"
        with self.assertRaisesRegex(ValueError, "Existing release differs"):
            self.deliver(archive(modified))
        self.current.symlink_to(self.releases / FIRST)
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.deliver(first)
        with self.assertRaisesRegex(ValueError, "Unexpected live release"):
            self.deliver(archive(payload(SECOND)), SECOND, "f" * 40)
        files = payload(SECOND, "https://github.com/leikunx/world/commit/" + SECOND)
        reuse = [path for path in files if path.startswith(CLIENT + "assets/")]
        self.deliver(archive(files, reuse), SECOND, FIRST)
        self.assertEqual(receipt.read_text(), SECOND + " " + FIRST)
        checks = self.releases / ".deploy" / SECOND / "SHA256SUMS"
        self.assertEqual(checks.read_bytes(), rx.core.manifest({k: digest(v) for k, v in files.items()}))
        asset = "dist/client/" + ENTRY
        self.assertFalse((self.releases / FIRST / asset).samefile(self.releases / SECOND / asset))

    def test_fails_closed_without_touching_live_service(self):
        blob = archive(payload())
        with rx.LOCK.open("wb") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with self.assertRaises(BlockingIOError):
                self.deliver(blob)
        with self.assertRaisesRegex(ValueError, "Archive SHA-256"):
            rx.receive(self.upload, "a" * 64, FIRST, "none")
        self.current.symlink_to(self.releases / "missing")
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.deliver(blob)
        self.assertTrue(self.current.is_symlink())
        self.assertFalse((self.releases / FIRST).exists())

    def test_rejects_unapproved_files_and_wrong_identity(self):
        for extra in ("release/.env", "release/profile.sqlite", "deploy/activate-release.sh",
                      CLIENT + "assets/private.json", CLIENT + "assets/../../local.js"):
            with self.subTest(extra=extra), self.assertRaisesRegex(ValueError, "Unexpected"):
                self.deliver(archive({**payload(), extra: b"unexpected"}))
        for key, replacement in [
            ("release/package.json", b'{"name":"world-xmu"}'), ("release/version.json", b"{}"),
            (CLIENT + "index.html", b"<title>Siming</title>"),
            (CLIENT + "white.html", payload()[CLIENT + "index.html"]),
            (CLIENT + "map-data.json", b"{}"), (CLIENT + "map-data.json", b"[NaN]"),
            (CLIENT + "favicon.svg", b"x" * 100_000),
            (next(path for path in payload() if path.endswith(".bin")), b"changed"),
        ]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.deliver(archive({**payload(), key: replacement}))
        for key in [CLIENT + ENTRY + ".br", "deploy/reload-mingde.sh", CLIENT + "white.html", CLIENT + WHITE,
                    CLIENT + "map-data.json",
                    "release/source-code/backend-service/index.ts"]:
            files = payload()
            del files[key]
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.deliver(archive(files))
        with self.assertRaisesRegex(ValueError, "needs the current release"):
            self.deliver(archive(payload(), [CLIENT + ENTRY]))
        self.assertFalse((self.releases / FIRST).exists())

    def test_rejects_wrong_changfeng_frame_even_with_matching_part_hash(self):
        for index in (0, 4, 5):
            files = payload()
            path = next(k for k in files if "changfeng-0-" in k and k.endswith(".bin"))
            data = bytearray(files[path])
            data[index] ^= 1
            tag = base64.urlsafe_b64encode(hashlib.sha256(data).digest())[:8].decode()
            for ext in ("", ".br", ".gz"):
                old = files.pop(path + ext)
                files[CLIENT + "assets/changfeng-0-" + tag + ".bin" + ext] = old if ext else bytes(data)
            with self.subTest(index=index), self.assertRaisesRegex(ValueError, "Changfeng Zstandard"):
                self.deliver(archive(files))
            self.assertFalse((self.releases / FIRST).exists())

    def test_gallery_checks_order_digest_and_declared_length_before_install(self):
        for error in ("order", "content", "length", "header"):
            files = payload()
            parts = sorted(k for k in files if "/gallery-cast-" in k and k.endswith(".bin"))
            page = CLIENT + "index.html"
            if error == "order":
                a, b = [k.removeprefix(CLIENT).encode() for k in parts[1:3]]
                files[page] = files[page].replace(a, b"tmp").replace(b, a).replace(b"tmp", b)
                reason = "gallery part order"
            elif error == "content":
                files[parts[2]] = files[parts[1]]
                reason = "Incorrect resource part"
            else:
                old = parts[0]
                data = bytearray(files[old])
                data[8 if error == "length" else 4] ^= 1
                tag = base64.urlsafe_b64encode(hashlib.sha256(data).digest())[:8].decode()
                new = CLIENT + "assets/gallery-cast-0-" + tag + ".bin"
                files[old] = bytes(data)
                for suffix in ("", ".br", ".gz"):
                    files[new + suffix] = files.pop(old + suffix)
                files[page] = files[page].replace(old.removeprefix(CLIENT).encode(), new.removeprefix(CLIENT).encode())
                reason = "gallery GLB"
            with self.subTest(error=error), self.assertRaisesRegex(ValueError, reason):
                self.deliver(archive(files))
            self.assertFalse((self.releases / FIRST).exists())

    def test_rejects_mismatched_assembled_character_size(self):
        files = payload()
        path = next(k for k in files if "egret-1-" in k and k.endswith(".bin"))
        data = files[path] + b"0"
        tag = base64.urlsafe_b64encode(hashlib.sha256(data).digest())[:8].decode()
        for ext in ("", ".br", ".gz"):
            old = files.pop(path + ext)
            files[CLIENT + "assets/egret-1-" + tag + ".bin" + ext] = old if ext else data
        with self.assertRaisesRegex(ValueError, "Incorrect character GLB length"):
            self.deliver(archive(files))
        self.assertFalse((self.releases / FIRST).exists())

    def test_rejects_unrelated_source_link_and_incomplete_resources(self):
        with self.assertRaisesRegex(ValueError, "version metadata"):
            self.deliver(archive(payload(github="https://github.com/leikunx/world/commit/" + SECOND)))
        source = payload()
        key = CLIENT + "map-data.json"
        for field in ("coordinates", "projected", "license", "attribution"):
            survey = json.loads(source[key])
            del survey[field]
            with self.subTest(missing=field), self.assertRaisesRegex(ValueError, "map data"):
                self.deliver(archive({**source, key: json.dumps(survey).encode()}))
        for stem in ("mingde", "architecture", "clock-1", "ortho-library-0", "ortho-gate-1", "egret-1", "lanyu-0",
                     "egret-lite-1", "lanyu-lite-0", "changfeng-0", "changfeng-1",
                     "gallery-cast-1", "gallery-cast"):
            files = {k: v for k, v in payload().items() if not k.startswith(CLIENT + "assets/" + stem + "-")}
            with self.subTest(stem=stem), self.assertRaisesRegex(ValueError, "Incomplete"):
                self.deliver(archive(files))
        self.assertFalse((self.releases / FIRST).exists())


if __name__ == "__main__":
    unittest.main()
