"""Opt-in POSIX capacity test. Uses only temporary files, local pipes and Unix sockets."""
import base64
from contextlib import contextmanager, redirect_stdout
import io
import json
import os
from pathlib import Path
import runpy
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DEPLOY = runpy.run_path(str(HERE.parent / "deploy-blob.py"))
STAGE, TX = DEPLOY["STAGE"], DEPLOY["TX"]
CONTROL, P = TX["CONTROL"], TX["P"]
MANAGER = runpy.run_path(str(HERE.parent / "manage-blob-worker.py"))
BUILD = runpy.run_path(str(HERE.parent / "siming-build.py"))
FIXTURE = runpy.run_path(str(HERE / "receive-release.test.py"))
IMPORT = runpy.run_path(str(HERE / "blob-stage.test.py"))
ACCOUNT = "exampleaccount"
MIB = 1024 * 1024
LIMIT = 128 * MIB

# Start a fresh interpreter for the worker, so its measured peak excludes
# the workstation, package and Blob fixture. Only GETs from the test tree.
WORKER = r"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import resource, runpy, socket, sys
root, version = Path(sys.argv[1]), sys.argv[2]
rx = runpy.run_path(str(root / version / "blob-worker.py"))
class Reader(rx["P"]["Storage"]):
    def request(self, api, method, path, statuses, *, limit):
        assert api == "blob" and method == "GET" and path.startswith("/world-artifacts/v1/")
        with (root / path[1:]).open("rb") as src:
            return 200, {}, src.read(limit+1)
store = Reader("exampleaccount", lambda: "")
with socket.socket(socket.AF_UNIX) as sock, ThreadPoolExecutor(4) as pool:
    sock.bind(str(root / (version + ".sock")))
    sock.listen(1)
    sock.settimeout(30)
    print("ready", flush=True)
    with sock.accept()[0] as conn:
        rx["serve"](store, pool, root / "cache", lambda: True, conn)
rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
print(rss if sys.platform == "darwin" else rss*1024)
"""

RELAY = r"""
from pathlib import Path
import runpy, socket, sys
root, version = Path(sys.argv[1]), sys.argv[2]
relay = runpy.run_path(str(root / version / "blob-submit.py"))
with socket.socket(socket.AF_UNIX) as conn:
    conn.settimeout(6)
    conn.connect(str(root / (version + ".sock")))
    print("WORLD_CHANNEL_READY", flush=True)
    relay["forward"](conn, 0, 1)
"""

# Run the receiver from the exact bytes assembled by the control script.
# Substitute only the host root, lock and final installer invocation. Never
# execute an installer or a system tool from the test archive.
RECEIVER = r"""
from pathlib import Path
import fcntl, runpy, sys
from types import SimpleNamespace
root = Path(__file__).parent
_, script, archive, digest, revision, previous, option, installer = sys.argv
assert option == "--await-main"
rx = runpy.run_path(script)
def switch(command, *, pass_fds, env, **kwargs):
    target = root / "releases/world-xmu"
    current = root / "services/world-xmu"
    assert command == ["/bin/bash", str(target/".deploy"/revision/rx["SCRIPT"]), revision, previous, str(pass_fds[0])]
    assert env["WORLD_XMU_AWAIT_MAIN"] == digest and current.readlink() == target/previous
    assert (target/".deploy"/revision/"archive.sha256").read_text() == digest+"\n"
    with (root/"lock").open() as other:
        try:
            fcntl.flock(other, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            pass
        else:
            raise AssertionError("Receiver lost the release lock")
    pins = " ".join([revision, previous, digest])
    print("READY_FOR_MAIN", pins, flush=True)
    assert sys.stdin.readline() == "ACTIVATE "+pins+"\n"
    current.with_name("world-xmu-previous").symlink_to(target/previous)
    current.unlink()
    current.symlink_to(target/revision)
    print("RELEASE_OK", revision)
rx["receive"].__globals__.update(ROOT=root, LOCK=root/"lock", CONFIG={}, subprocess=SimpleNamespace(run=switch))
rx["receive"](Path(archive), digest, revision, previous, await_main=installer)
"""

# Use the shared writer and native receiver fixture with real, distinct
# incompressible assets, all inside the existing entry and resource limits.
PACKAGE = r"""
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { writeArchive } from "./deployment/scripts/release-archive.ts";
const out = process.env.TEST_OUTPUT;
const { entries, epoch, revision } = JSON.parse(readFileSync(out + "/input.json", "utf8"));
const contents = new Map(Object.entries(entries).map(([k,v]) => [k, () => Buffer.from(v, "base64")]));
for (let i = 0; i < Number(process.env.TEST_COUNT); i++)
  contents.set("release/dist/client/assets/capacity-" + i + ".webp", () => randomBytes(98000));
await writeArchive(contents, epoch, out, revision);
"""


def package(root, count=1360):
    files = FIXTURE["payload"]((HERE.parent / "activate-release.sh").read_bytes())
    host = FIXTURE["rx"].HOST
    files["deploy/" + host] = (ROOT / "nginx-routing/nginx/sites-available" / host).read_bytes()
    for unit in ("world-xmu.service", "world-xmu-social.service"):
        files["deploy/" + unit] = (ROOT / "nginx-routing/systemd" / unit).read_bytes()
    files["deploy/reload-certificate.sh"] = (HERE.parent / "reload-certificate.sh").read_bytes()
    revision = FIXTURE["NEW"]
    entries = {name: base64.b64encode(data).decode() for name, data in files.items()}
    (root / "input.json").write_text(json.dumps(dict(entries=entries, epoch=FIXTURE["TIME"], revision=revision)))
    subprocess.run(["bun", "--no-env-file", "--eval", PACKAGE], check=True, cwd=ROOT, stderr=subprocess.PIPE,
                   env={**os.environ, "TEST_OUTPUT": str(root), "TEST_COUNT": str(count)}, timeout=120)
    path = root / f"world-xmu-{revision}.tar.gz"
    # An optional, nonempty gzip comment brings this private fixture to the
    # exact byte boundary without changing any tar entry, CRC or unpacked byte.
    raw = path.read_bytes()
    assert raw[:4] == b"\x1f\x8b\x08\x00" and LIMIT - MIB < len(raw) < LIMIT
    with path.open("wb") as out:
        out.write(raw[:3] + b"\x10" + raw[4:10])
        out.write(b"x" * (LIMIT - len(raw) - 1) + b"\0")
        out.write(memoryview(raw)[10:])
    digest = BUILD["RX"]["archive_digest"](path)
    path.with_name(path.name + ".sha256").write_text(f"{digest}  {path.name}\n")
    return path, len(raw)


@contextmanager
def isolated_worker(root, *, legacy=False):
    version, files = MANAGER["bundle"](ACCOUNT, legacy=legacy)
    dest = root / version
    dest.mkdir()
    for name, body in files.items():
        (dest / name).write_bytes(body)
    (root / MANAGER["UNIT"]).write_bytes(files[MANAGER["UNIT"]])
    (root / "cache").mkdir()

    def remote(script):
        body = script.read_text().replace("/opt/world-blob", str(root))
        body = body.replace("/etc/systemd/system", str(root)).replace("/run/world-blob", str(root))
        if sys.platform == "darwin":
            # BSD sha256sum needs an explicit stdin filename.
            body = body.replace("sha256sum --check --status <<", "sha256sum -c --status - <<")
        shims = """hostname() { echo vm-world-leikunx; }
systemctl() { [[ $1 =~ ^is-(active|enabled)$ && $2 == --quiet && $3 == world-blob-pull.service ]]; }
"""
        return subprocess.check_output(["/bin/bash", "-c", shims + body], text=True,
                                       env={"PATH": os.environ["PATH"]}, stderr=subprocess.PIPE, timeout=10)

    def local_command(command):
        assert command.endswith(f"/opt/world-blob/{version}/blob-submit.py")
        return [sys.executable, "-IB", "-c", RELAY, str(root), version]

    def storage(store, api, method, path, statuses, *, body=None, headers=None):
        assert api == "blob" and path.startswith("/world-artifacts/v1/") and ".." not in path
        item = root / path[1:]
        if method == "HEAD":
            if not item.exists():
                return 404, {}, b""
            return 200, {"Content-Length": str(item.stat().st_size), "ETag": "prior",
                         "x-ms-meta-sha256": P["sha"](item.read_bytes())}, b""
        assert method == "PUT" and headers["If-None-Match"] == "*" and headers["x-ms-meta-sha256"] == P["sha"](body)
        item.parent.mkdir(parents=True, exist_ok=True)
        with item.open("xb") as out:
            out.write(body)
        return 201, {"ETag": "created"}, b""

    with patch.dict(os.environ, WORLD_BLOB_WORKER_VERSION=version), \
            patch.dict(TX["A"]["CONTROL"], remote=remote, ssh_command=local_command), \
            patch.object(P["Storage"], "request", storage), \
            subprocess.Popen([sys.executable, "-IB", "-c", WORKER, str(root), version],
                             text=True, stdout=subprocess.PIPE) as proc:
        try:
            assert proc.stdout.readline().strip() == "ready"
            assert TX["verify_worker"](ACCOUNT) == version
            yield version, TX["Publisher"](ACCOUNT, lambda: "")
            assert proc.wait(timeout=10) == 0
            peak = int(proc.stdout.readline())
            print(json.dumps(dict(worker=version, workerPeakRSSBytes=peak)))
            assert 0 < peak < 96*MIB
        finally:
            if proc.poll() is None:
                proc.kill()


class Capacity(unittest.TestCase):
    def test_writer_rejects_oversize_before_publishing_either_file(self):
        with tempfile.TemporaryDirectory(dir="/tmp") as tmp:
            root = Path(tmp).resolve()
            with self.assertRaises(subprocess.CalledProcessError) as failed:
                package(root, count=1376)
            self.assertIn(b"128 MiB", failed.exception.stderr)
            self.assertEqual(list(root.iterdir()), [root / "input.json"])

    def test_small_archive_with_pinned_v1_preflight_and_journal(self):
        with tempfile.TemporaryDirectory(dir="/tmp") as tmp:
            root = Path(tmp).resolve()
            path = root / "fixture"
            data = b"pinned v1 bytes"
            path.write_bytes(data)
            spec = dict(action="stage", service="world-ujs", revision="a"*40, previous="b"*40,
                        siming="c"*40, site="d"*64, size=len(data), digest=P["sha"](data))
            args = SimpleNamespace(service=spec["service"], revision=spec["revision"], archive=path,
                                   release_checkout=ROOT, streams=4, mode="cache", style="pipeline",
                                   journal=root / "cache.jsonl")
            with isolated_worker(root, legacy=True) as (version, store), \
                    patch.dict(TX["run"].__globals__, environment=lambda: (ACCOUNT, "local"),
                               store_for=lambda account: store, review=lambda *a, **kw: (spec, data)), \
                    patch.dict(CONTROL, healthy=lambda *a, **kw: None), redirect_stdout(io.StringIO()):
                TX["run"](args, False, (), planned=spec)
                rows = STAGE["private_rows"](args.journal)
                self.assertEqual(rows[0]["worker"], version)
                self.assertEqual(STAGE["checked_receipt"](args.journal, spec, ACCOUNT, "local"), rows[1]["id"])
                self.assertEqual((root / "cache" / spec["digest"]).read_bytes(), data)
                prior_log = runpy.run_path(str(HERE / "blob-deploy.test.py"))["prior_log"]
                prior_log(root / "release.jsonl", ["started", "cached", "reconcile"], spec)
                prior_log(root / "import.jsonl", ["in_flight", "uncertain"], dict(spec, cacheId=rows[1]["id"]))
                with patch.dict(TX, environment=lambda: (ACCOUNT, "local")):
                    self.assertEqual(DEPLOY["resume_stage"](args.journal, spec, ROOT), rows[1]["id"])
                with self.assertRaisesRegex(ValueError, "v2 worker"):
                    TX["verify_worker"](ACCOUNT, size=32*MIB + 1)
                for name in MANAGER["bundle"](ACCOUNT)[1]:
                    file = root / version / name
                    contents = file.read_bytes()
                    file.write_bytes(contents + b"\n")
                    with self.assertRaises(subprocess.CalledProcessError):
                        TX["verify_worker"](ACCOUNT)
                    file.write_bytes(contents)
                with patch.dict(os.environ, WORLD_BLOB_WORKER_VERSION=MANAGER["bundle"](ACCOUNT)[0]):
                    with self.assertRaisesRegex(ValueError, "SSH cache receipt"):
                        STAGE["checked_receipt"](args.journal, spec, ACCOUNT, "local")
                    with self.assertRaises(subprocess.CalledProcessError):
                        TX["verify_worker"](ACCOUNT, size=32*MIB + 1)
                active = root / MANAGER["UNIT"]
                active.write_bytes(b"mismatched unit")
                with self.assertRaises(subprocess.CalledProcessError):
                    TX["verify_worker"](ACCOUNT)
                active.write_bytes((root / version / MANAGER["UNIT"]).read_bytes())
                (root / (version + ".sock")).unlink()
                with self.assertRaises(subprocess.CalledProcessError):
                    TX["verify_worker"](ACCOUNT)

    def exercise_prepared_stream(self, native, request, stage, archive):
        # Execute the complete bounded program and assembly over real pipes.
        # Reuse the receiver test's isolated service, CPU and link shims.
        root = archive.parent
        tools = root / "tools"
        tools.mkdir()
        for name in "base64 cat cmp ln mkdir mktemp python3 readlink realpath sha256sum stat".split():
            (tools / name).symlink_to(shutil.which(name))
        (root / "cpu").write_text("cpu 0 0 0 0 0 0 0 0\ncpu 5 0 0 95 0 0 0 0\n" * 2)
        (root / "received.py").write_text(RECEIVER)
        current = root / "services/world-xmu"
        current.parent.mkdir(mode=0o700)
        stage.parent.chmod(0o755)
        previous = stage.parent / native.expected
        previous.mkdir(mode=0o700)
        (previous / "version.json").write_text(json.dumps(dict(commitId=native.expected)))
        (stage.parent / ".deploy" / native.expected).mkdir(parents=True, mode=0o700)
        current.symlink_to(stage.parent / native.expected)
        script = shlex.split(request)[3].replace("/srv/world/releases/world-xmu", str(stage.parent))
        script = script.replace("/srv/world/services/world-xmu", str(current)).replace(" < /proc/stat", " <&7")
        script = script.replace("PATH=/usr/sbin:/usr/bin:/sbin:/bin", 'PATH="$sandbox/tools"')
        self.assertNotIn("/srv/world", script)
        shims = runpy.run_path(str(HERE / "siming-control.test.py"))["SHIMS"]
        local = "exec /bin/bash -c " + shlex.quote(shims + script) + "\n"
        installer = P["sha"]((HERE.parent / "activate-release.sh").read_bytes())
        launch = ["/usr/bin/env", "-i", f"sandbox={root}", f"scripts={HERE.parent}", f"archive={archive}",
                  f"rev={native.revision}", f"old={native.expected}", f"sha={native.sha}",
                  f"installer={installer}", "/bin/bash", "-s"]
        markers = native.prepare()[2]
        switch = CONTROL["XMU"]["prepared_switch"]
        decisions = []
        with patch.object(native, "prepare", return_value=(launch, local, markers)), \
                patch.dict(switch.__globals__, wait_for_campus=lambda _: None):
            switch(native, root / "controls.jsonl", lambda: decisions.append(current.readlink()))
        self.assertEqual(decisions, [stage.parent / native.expected])
        self.assertEqual(current.readlink(), stage.parent / native.revision)

    def test_old_and_new_workers_at_the_transition(self):
        for legacy, size in ((True, 1), (True, 32*MIB-1), (True, 32*MIB), (False, 32*MIB), (False, 32*MIB+1)):
            with self.subTest(legacy=legacy, size=size), tempfile.TemporaryDirectory(dir="/tmp") as tmp:
                root = Path(tmp).resolve()
                data = os.urandom(size)
                job = TX["new_job"]("cache", "world-suzhou", "a"*40, data)
                if size <= 32*MIB:
                    old = MANAGER["v1_file"]("blob-protocol.py")
                    namespace = {}
                    exec(compile(old, "<pinned v1 protocol>", "exec"), namespace)
                    self.assertEqual(namespace["encode"](namespace["manifest"]("world-suzhou", "a"*40, data)),
                                     P["encode"](job["manifest"]))
                with isolated_worker(root, legacy=legacy) as (version, store):
                    result = TX["transfer"](store, job, data, 4, "pipeline", worker=version)
                self.assertTrue(result["withinOne"] and result["withinTen"])
                self.assertEqual((root / "cache" / result["sha256"]).read_bytes(), data)
                print(json.dumps({k: result[k] for k in ("bytes", "parts", "totalSeconds", "tailSeconds")}))

    def test_full_archive_through_replay_plan_relay_cache_stage_and_preparation(self):
        with tempfile.TemporaryDirectory(dir="/tmp") as tmp:
            root = Path(tmp).resolve()
            path, raw = package(root)
            self.assertEqual(path.stat().st_size, LIMIT)
            self.assertGreaterEqual(path.stat().st_blocks * 512, LIMIT)
            revision = FIXTURE["NEW"]
            previous = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True, cwd=ROOT).strip()
            digest = BUILD["replay"](path, None, revision, root / "replay")
            args = SimpleNamespace(service="world-xmu", revision=revision, previous=previous, siming=previous,
                                   archive=path, release_checkout=ROOT, mode="cache", style="pipeline",
                                   streams=4, journal=root / "cache.jsonl")
            # The fixture revision is synthetic. Only the Git diff is simulated.
            with patch.dict(DEPLOY["SITE"]["unchanged"].__globals__, git=lambda *cmd: ""):
                native, spec = DEPLOY["plan"](args)
                DEPLOY["check_preparation"](args, native.data, native)
            self.assertEqual((native.sha, spec["digest"], spec["size"]), (digest, digest, LIMIT))
            self.assertEqual(len(native.parts), 1024)
            with isolated_worker(root) as (version, store), \
                    patch.dict(TX["run"].__globals__, environment=lambda: (ACCOUNT, "local"),
                               store_for=lambda account: store), \
                    patch.dict(CONTROL, check_checkout=lambda checkout, target: CONTROL["reviewed_site"](target),
                               healthy=lambda *a, **kw: None), redirect_stdout(io.StringIO()):
                TX["run"](args, False, (revision, previous, previous, path), planned=spec)
                self.assertTrue(STAGE["checked_receipt"](args.journal, spec, ACCOUNT, "local"))
            receipt = STAGE["private_rows"](args.journal)[2]
            self.assertEqual((receipt["parts"], receipt["uploadedBytes"]), (32, LIMIT))
            reserve = runpy.run_path(str(HERE.parent / "blob-worker.py"))["reserve"]
            reserve(root / "cache", LIMIT)
            prior = root / "cache" / ("0"*64)
            prior.write_bytes(b"x")
            with self.assertRaisesRegex(ValueError, "cache capacity"):
                reserve(root / "cache", LIMIT)
            os.utime(prior, (1, 1))
            reserve(root / "cache", LIMIT)
            self.assertFalse(prior.exists())
            (root / "releases").mkdir()
            stage = IMPORT["ImportTests"]().run_import(root / "releases", native.data, args.service,
                                                       cached=root / "cache", spec=spec)
            self.assertEqual(sorted(p.name for p in stage.iterdir()), [f"{n:04}" for n in range(1024)])
            for n, expected in enumerate(native.parts):
                self.assertEqual((stage / f"{n:04}").read_bytes(), expected)
            _, request, _ = native.prepare()
            shell = shlex.split(request)
            self.assertEqual(shell[:3], ["exec", "/bin/bash", "-c"])
            self.assertEqual(len(shell), 4)
            self.assertLess(len(request.encode("ascii")), 120000)
            for script in (request, shell[3], native.status(), native.activate()[0], native.clean()[0]):
                self.assertLess(len(script.encode("ascii")), 180000)
                subprocess.run(["bash", "-n"], input=script, text=True, check=True)
            start = time.monotonic()
            self.exercise_prepared_stream(native, request, stage, path)
            prepared = round(time.monotonic() - start, 6)
            print(json.dumps(dict(builtBytes=raw, bytes=LIMIT, blocks=len(native.parts),
                                  prepareBytes=len(request), prepareSeconds=prepared, statusBytes=len(native.status()),
                                  cleanBytes=len(native.clean()[0]), totalSeconds=receipt["totalSeconds"],
                                  tailSeconds=receipt["tailSeconds"], guest=receipt["guest"])))
            with path.open("ab") as file:
                file.write(b"!")
            with self.assertRaisesRegex(ValueError, "128 MiB"):
                DEPLOY["plan"](args)
            with self.assertRaisesRegex(ValueError, "compressed archive size"):
                BUILD["replay"](path, None, revision, root / "too-big")
            with self.assertRaisesRegex(ValueError, "Invalid upload"), tempfile.TemporaryFile() as snapshot:
                BUILD["RX"]["snapshot"](path, digest, snapshot)
            with path.open("rb") as source, self.assertRaisesRegex(ValueError, "compressed archive size"):
                BUILD["RX"]["unpack"](source, root / "too-big", revision)
            data = path.read_bytes()
            with self.assertRaisesRegex(ValueError, "Invalid object size"):
                STAGE["descriptor"](data, dict(spec, size=LIMIT+1, digest=P["sha"](data)))
            with self.assertRaises(ValueError):
                TX["new_job"]("cache", args.service, revision, data)


if __name__ == "__main__":
    unittest.main()
