"""Local protocol tests with a real sender, SSH relay, worker, filesystem and a fake Blob store."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager, ExitStack
import json
import os
from pathlib import Path
from types import SimpleNamespace
import shutil
import socket
import ssl
import io
import runpy
import subprocess
import tempfile
import threading
import time
import unittest
from unittest.mock import Mock, patch

DIR = Path(__file__).resolve().parents[1]
RUN = runpy.run_path(str(DIR / "manage-blob-worker.py"))
TX = RUN["SENDER"]
RX = runpy.run_path(str(DIR / "blob-worker.py"))
RELAY = runpy.run_path(str(DIR / "blob-submit.py"))
REPORT = runpy.run_path(str(DIR / "report-blob.py"))
P = RX["P"]
A = TX["A"]
SERVICE = "world-xmu-zhangzhou"


# The Linux worker remains unchanged. Emulate its POSIX file operations only
# in the Windows test process, using real disk space, reads and writes.
if os.name == "nt":
    class WindowsDisk:
        def __init__(self):
            self.lock = threading.Lock()

        def __getattr__(self, name):
            return getattr(os, name)

        def statvfs(self, root):
            return SimpleNamespace(f_bavail=shutil.disk_usage(root).free, f_frsize=1)

        def pread(self, fd, size, offset):
            with self.lock:
                os.lseek(fd, offset, os.SEEK_SET)
                return os.read(fd, size)

        def pwrite(self, fd, data, offset):
            with self.lock:
                os.lseek(fd, offset, os.SEEK_SET)
                return os.write(fd, data)

        def replace(self, source, target):
            import win32file
            win32file.MoveFileEx(str(source), str(target), 0x1 | 0x8)  # replace, write through

        # Windows MoveFileEx above includes the directory durability step.
        O_DIRECTORY = 0x10000000

        def open(self, path, flags):
            if flags & self.O_DIRECTORY:
                return Path(path).stat()
            return os.open(path, flags)

        def fsync(self, fd):
            if not isinstance(fd, os.stat_result):
                os.fsync(fd)

        def close(self, fd):
            if not isinstance(fd, os.stat_result):
                os.close(fd)

    RX["pull"].__globals__["os"] = WindowsDisk()


class Fake:
    def __init__(self):
        self.files = {}
        self.account = "exampleaccount"
        self.first = threading.Event()
        self.wait_for_pull = False
        self.pending = None
        self.gets = []

    def put(self, name, data, unique=False):
        if self.wait_for_pull and self.files:
            if not self.first.wait(4):
                raise TimeoutError("No pull while uploading")
            time.sleep(.012)
        if name in self.files:
            if unique or self.files[name] != data:
                raise ValueError("Unexpected overwrite")
            return "old", False
        self.files[name] = data
        return "new", True

    def get(self, name, size):
        self.gets.append(name)
        if name in self.files:
            self.first.set()
        return self.files.get(name)

    def delete_probe(self, name, etag):
        assert etag == "new" and name.startswith("probes/")
        del self.files[name]


def make(size=P["PROBE"], mode="probe"):
    data = os.urandom(size)
    job = TX["new_job"](mode, SERVICE, "1" * 40, data)
    job["sentMs"] = time.time_ns() // 1_000_000
    return job, data


@contextmanager
def worker(store, root, module=TX):
    """Run the actual command relay and worker using pipes and a private Unix socket pair."""
    @contextmanager
    def local(selected):
        assert selected == RUN["delivery_bundle"](store.account)[0]
        if os.name == "nt":
            # Windows select accepts only sockets. Feed the worker the same
            # wire frames directly. The Linux relay is covered by live probes.
            with ExitStack() as cleanup:
                client, peer = (cleanup.enter_context(s) for s in socket.socketpair())
                pool = cleanup.enter_context(ThreadPoolExecutor(4))
                tasks = cleanup.enter_context(ThreadPoolExecutor(1))
                guest = tasks.submit(RX["serve"], store, pool, root, lambda: True, peer)
                class Writer:
                    def write(self, data):
                        client.sendall(data)
                    def flush(self):
                        pass
                    def close(self):
                        client.shutdown(socket.SHUT_WR)
                with client.makefile("rb") as rx:
                    yield Writer(), rx
                guest.result(timeout=3)
            return
        tx_read, tx_write = os.pipe()
        rx_read, rx_write = os.pipe()
        with ExitStack() as cleanup:
            local, peer = (cleanup.enter_context(s) for s in socket.socketpair())
            pool = cleanup.enter_context(ThreadPoolExecutor(4))
            tasks = cleanup.enter_context(ThreadPoolExecutor(2))
            def serve():
                with peer:
                    RX["serve"](store, pool, root, lambda: True, peer)
            def forward():
                with os.fdopen(tx_read, "rb"), os.fdopen(rx_write, "wb"), local:
                    RELAY["forward"](local, tx_read, rx_write)
            guest = tasks.submit(serve)
            stdio = tasks.submit(forward)
            with os.fdopen(tx_write, "wb") as tx, os.fdopen(rx_read, "rb") as rx:
                yield tx, rx
            guest.result(timeout=3)
            stdio.result(timeout=3)
    with patch.dict(module["transfer"].__globals__, channel=local):
        yield


class Protocol(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ)
        env.start()
        self.addCleanup(env.stop)
        os.environ.pop("WORLD_BLOB_WORKER_VERSION", None)

    def test_canonical_versions_and_full_wire_bounds_for_every_owner(self):
        mib = 1024 * 1024
        self.assertEqual((P["PROBE"], P["V1_LIMIT"], P["LIMIT"]), (10*mib, 32*mib, 128*mib))
        sizes = [(1, 1, 1), (10*mib, 1, 10), (32*mib - 1, 1, 32), (32*mib, 1, 32),
                 (32*mib + 1, 2, 9), (36*mib, 2, 9), (128*mib - 1, 2, 32), (128*mib, 2, 32)]
        for size, v, count in sizes:
            self.assertEqual(P["layout"](size), (v, mib if v == 1 else 4*mib))
            for owner in (*TX["SERVICES"], "world-" + "z"*57):
                manifest = dict(v=v, revision="f"*40, size=size, service=owner, sha256="e"*64,
                                chunks=[f"{n:064x}" for n in range(count)])
                job = dict(mode="cache", manifest=manifest, id="b"*32, sentMs=10**13 - 1)
                P["validate"](job, now=job["sentMs"])
                plan = P["encode"](job) + b"\n"
                indexes = b"".join(f"{n}\n".encode() for n in range(count))
                self.assertLessEqual(len(plan), 3072)
                self.assertLessEqual(len(plan + indexes + b"commit\n"), 4096)
                for change in (dict(v=3-v), dict(v=True), dict(chunks=manifest["chunks"][:-1]),
                               dict(chunks=manifest["chunks"]+["d"*64]), dict(piece=4*mib)):
                    with self.assertRaises(ValueError):
                        P["validate"](dict(job, manifest={**manifest, **change}))
        for size in (True, False, 0, -1, 128*mib + 1, 128.0*mib):
            with self.assertRaises(ValueError):
                P["check_manifest"](dict(manifest, size=size))
        with self.assertRaisesRegex(ValueError, "test size"):
            P["validate"](dict(job, mode="probe"))

    def test_legacy_delivery_requires_the_exact_account_bundle_before_any_write(self):
        account = "exampleaccount"
        old, files = RUN["bundle"](account, legacy=True)
        current, installed = RUN["bundle"](account)
        self.assertNotEqual(old, current)
        self.assertEqual(files["blob-submit.py"], installed["blob-submit.py"])
        self.assertEqual(files[RUN["UNIT"]].replace(old.encode(), current.encode()), installed[RUN["UNIT"]])
        with patch.dict(os.environ, WORLD_BLOB_WORKER_VERSION=old):
            self.assertEqual(RUN["delivery_bundle"](account, P["V1_LIMIT"]), (old, files))
            with self.assertRaisesRegex(ValueError, "Unrecognized"):
                RUN["delivery_bundle"]("differentaccount", 1)
            with patch.dict(A["CONTROL"], remote=Mock(side_effect=AssertionError)), \
                    self.assertRaisesRegex(ValueError, "v2 worker"):
                TX["verify_worker"](account, size=P["V1_LIMIT"]+1)
            job, data = make(37, "cache")
            store = Fake()
            with patch.dict(TX["transfer"].__globals__, channel=Mock(side_effect=AssertionError)), \
                    self.assertRaisesRegex(ValueError, "changed since preflight"):
                TX["transfer"](store, job, data, 4, "pipeline", worker=current)
            self.assertEqual(store.files, {})
        for value in ("", "f"*64, "old", old+"\n"):
            with patch.dict(os.environ, WORLD_BLOB_WORKER_VERSION=value), self.assertRaises(ValueError):
                RUN["delivery_bundle"](account, 1)
        with patch.object(subprocess, "check_output", return_value=b"changed"), \
                self.assertRaisesRegex(ValueError, "Unverified legacy"):
            RUN["bundle"](account, legacy=True)

    def test_preflight_reads_both_resources_and_rejects_wrong_region_or_no_identity(self):
        reads = threading.Barrier(2, timeout=3)
        vm = dict(region="southeastasia", kind="SystemAssigned", identity="vm")
        def guest():
            reads.wait()
            return vm
        def properties(account):
            reads.wait()
            return dict(name=account, location="eastasia")
        with patch.dict(A, selected=lambda: "exampleaccount", machine=guest, store_properties=properties):
            with self.assertRaisesRegex(ValueError, "region"):
                TX["environment"]()
            vm["identity"] = None
            with self.assertRaisesRegex(ValueError, "identity"):
                TX["environment"]()

    @unittest.skipIf(os.name == "nt", "The SSH relay uses POSIX file descriptors")
    def test_relay_and_worker_still_enforce_independent_frame_limits(self):
        with ExitStack() as stack:
            sender, source, relay, peer = [stack.enter_context(s) for s in
                                           (*socket.socketpair(), *socket.socketpair())]
            sender.sendall(b"x" * 4097)
            with self.assertRaisesRegex(ValueError, "Oversized request"):
                RELAY["forward"](relay, source.fileno(), sender.fileno())
        store = Fake()
        job, data = make(10, "cache")
        store.files[P["blob_name"](job, 0)] = data
        store.files[P["blob_name"](job)] = P["encode"](job["manifest"])
        for length in (3072, 3073):
            with self.subTest(length=length), ExitStack() as stack:
                root = Path(stack.enter_context(tempfile.TemporaryDirectory()))
                client, guest = [stack.enter_context(s) for s in socket.socketpair()]
                pool = stack.enter_context(ThreadPoolExecutor(4))
                client.sendall(P["encode"](job).ljust(length-1) + b"\n0\ncommit\n")
                client.shutdown(socket.SHUT_WR)
                RX["serve"](store, pool, root, lambda: True, guest)
                guest.shutdown(socket.SHUT_WR)
                with client.makefile("rb") as replies:
                    states = [json.loads(line)["state"] for line in replies]
                self.assertEqual(states, ["accepted", "first", "cached"] if length == 3072 else ["rejected"])
                self.assertEqual(bool(list(root.iterdir())), length == 3072)

    def test_preflight_failure_never_starts_a_transfer(self):
        ready = threading.Barrier(3, timeout=3)
        def verify(account):
            ready.wait()
            return "a" * 64
        def publisher(account):
            ready.wait()
            return Fake()
        def unavailable():
            ready.wait()
            raise ValueError("No fresh CPU sample")
        args = SimpleNamespace(release_checkout=DIR, trials=1, service=SERVICE)
        with patch.dict(TX["run"].__globals__, environment=lambda: ("exampleaccount", "region"),
                        verify_worker=verify, store_for=publisher), \
                patch.dict(TX["CONTROL"], cpu=unavailable), self.assertRaisesRegex(ValueError, "CPU"):
            TX["run"](args, True, ())

    def test_last_probe_checks_cpu_during_cleanup_and_requires_both(self):
        for failure in ("", "cpu", "cleanup"):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as directory, ExitStack() as stack:
                root = Path(directory)
                cache = root / "cache"
                cache.mkdir()
                store = Fake()
                store.close = lambda: None
                deleting, sampled = threading.Event(), threading.Event()
                delete = store.delete_probe
                def cleanup(name, etag):
                    deleting.set()
                    self.assertTrue(sampled.wait(3))
                    delete(name, etag)
                    if failure == "cleanup":
                        raise ValueError("cleanup failed")
                store.delete_probe = cleanup
                calls = []
                def cpu():
                    calls.append(True)
                    if len(calls) == 2:
                        sampled.set()
                        self.assertTrue(deleting.wait(3))
                        if failure == "cpu":
                            raise ValueError("cpu failed")
                stack.enter_context(worker(store, cache))
                stack.enter_context(patch.dict(TX["run"].__globals__, environment=lambda: (store.account, "region"),
                                    verify_worker=lambda account: RUN["bundle"](account)[0],
                                    store_for=lambda account: store))
                stack.enter_context(patch.dict(TX["CONTROL"], cpu=cpu))
                stack.enter_context(patch("sys.stdout", new=io.StringIO()))
                args = SimpleNamespace(release_checkout=DIR, trials=1, style="pipeline", streams=2,
                                       journal=root / "run.jsonl", service=SERVICE, mode="probe")
                if failure:
                    with self.assertRaisesRegex(ValueError, failure+" failed"):
                        TX["run"](args, True, ())
                else:
                    TX["run"](args, True, ())
                rows = [json.loads(x) for x in args.journal.read_text().splitlines()]
                self.assertEqual(len(calls), 2)
                self.assertEqual(rows[-1]["state"], "uncertain" if failure else "confirmed")
                if not failure:
                    self.assertGreater(rows[-1]["runSeconds"], rows[2]["totalSeconds"])
                    self.assertGreater(rows[-1]["postflightSeconds"], 0)
                self.assertFalse(store.files)
                self.assertFalse(list(cache.iterdir()))

    def test_worker_verification_checks_all_installed_files_over_ssh(self):
        version, files = RUN["bundle"]("exampleaccount")
        def reply(script):
            text = script.read_text()
            subprocess.run(["bash", "-n"], input=text, text=True, check=True)
            self.assertIn("/run/world-blob/" + version + ".sock", text)
            for name, body in files.items():
                self.assertIn(P["sha"](body) + "  " + name, text)
            return "READY " + version + "\n"
        with patch.dict(A["CONTROL"], remote=reply):
            self.assertEqual(TX["verify_worker"]("exampleaccount"), version)
        with patch.dict(A["CONTROL"], remote=lambda _: "READY old"), self.assertRaises(ValueError):
            TX["verify_worker"]("exampleaccount")

    def test_concurrent_receipt_consumers_on_one_workstation_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict(A["CONTROL"], lock_directory=lambda: Path(folder)):
            with TX["transfer_slot"]():
                with self.assertRaisesRegex(RuntimeError, "active"), TX["transfer_slot"]():
                    self.fail("overlapping publishers")
            with TX["transfer_slot"]():
                pass
            if os.name == "nt":
                self.assertEqual(list(Path(folder).iterdir()), [])  # kernel event, no lock file
                return
            next(Path(folder).iterdir()).chmod(0o644)
            with self.assertRaisesRegex(ValueError, "Unsafe"), TX["transfer_slot"]():
                self.fail("unprotected lock")

    def test_pipeline_works_before_last_upload_and_probe_leaves_nothing(self):
        store = Fake()
        store.wait_for_pull = True
        job, data = make()
        with tempfile.TemporaryDirectory() as d, worker(store, Path(d)):
            result = TX["transfer"](store, job, data, 1, "pipeline")
            self.assertTrue(result["overlapObserved"])
            self.assertEqual(len(store.gets), 11)
            self.assertLess(result["firstSignalSeconds"], result["lastPartSeconds"])
            self.assertEqual(result["guest"]["sha256"], P["sha"](data))
            self.assertEqual(result["uploadedBytes"], len(data))
            self.assertEqual(store.files, {})
            self.assertEqual(os.listdir(d), [])

    def test_full_campus_archive_fits_the_relay_and_all_private_stages(self):
        size = 128 * 1024 * 1024
        self.assertEqual(size, P["LIMIT"])
        self.assertEqual(size, TX["CONTROL"]["RX"]["MAX_BYTES"])
        self.assertEqual(size, TX["CONTROL"]["XMU"]["MAX_BYTES"])
        store = Fake()
        job, data = make(size, "cache")
        with tempfile.TemporaryDirectory() as d, worker(store, Path(d)):
            result = TX["transfer"](store, job, data, 4, "pipeline")
            self.assertEqual(result["guest"]["partRequests"], 32)
            self.assertEqual(result["guest"]["sha256"], P["sha"](data))
            self.assertEqual((Path(d) / P["sha"](data)).read_bytes(), data)
        with self.assertRaisesRegex(ValueError, "Invalid archive size"):
            TX["new_job"]("cache", SERVICE, "1" * 40, data + b"x")

    def test_ready_pull_and_incremental_reuse_are_exact(self):
        store = Fake()
        job, data = make(2 * P["CHUNK"] + 53, "cache")
        with tempfile.TemporaryDirectory() as d, worker(store, Path(d)):
            result = TX["transfer"](store, job, data, 3, "ready")
            self.assertEqual(result["guest"]["state"], "cached")
            self.assertEqual((Path(d) / P["sha"](data)).read_bytes(), data)
            self.assertGreaterEqual(result["firstSignalSeconds"], result["uploadSeconds"])
            next_data = data[:-1] + bytes([data[-1] ^ 1])
            next_job = TX["new_job"]("cache", SERVICE, "2" * 40, next_data)
            result = TX["transfer"](store, next_job, next_data, 3, "pipeline")
            self.assertEqual(result["reusedBytes"], 2 * P["CHUNK"])
            self.assertEqual(result["uploadedBytes"], 53)
            self.assertEqual((Path(d) / P["sha"](next_data)).read_bytes(), next_data)
            result = TX["transfer"](store, next_job, next_data, 3, "ready")
            self.assertEqual(result["uploadedBytes"], 0)

    def test_v2_short_tail_reuse_and_failed_retries_preserve_the_prior_cache(self):
        store = Fake()
        job, data = make(P["V1_LIMIT"] + 1, "cache")
        with tempfile.TemporaryDirectory() as d, worker(store, Path(d)):
            root = Path(d)
            first = TX["transfer"](store, job, data, 4, "pipeline")
            self.assertEqual(first["parts"], 9)
            changed = data[:-1] + bytes([data[-1] ^ 1])
            following = TX["new_job"]("cache", SERVICE, "2"*40, changed)
            result = TX["transfer"](store, following, changed, 4, "pipeline")
            self.assertEqual((result["uploadedBytes"], result["reusedBytes"]), (1, len(data)-1))
            expected = {first["sha256"], result["sha256"]}
            indexes = b"8\n7\n6\n5\n4\n3\n2\n1\n0\ncommit\n"
            tail = P["blob_name"](job, 8)
            for fault in ("empty", "long", "digest", "whole", "seal", "timeout", "disconnect"):
                with self.subTest(fault=fault), ThreadPoolExecutor(4) as pool:
                    manifest = dict(job["manifest"])
                    if fault == "whole":
                        manifest["sha256"] = "0"*64
                    if fault == "digest":
                        manifest["chunks"] = manifest["chunks"][:-1] + ["f"*64]
                    bad = dict(job, manifest=manifest)
                    objects = {P["blob_name"](bad): P["encode"](manifest)}
                    if fault in ("empty", "long"):
                        objects[tail] = b"" if fault == "empty" else b"xx"
                    if fault == "digest":
                        objects[P["blob_name"](bad, 8)] = data[-1:]
                    if fault == "seal":
                        objects[P["blob_name"](bad)] = b"bad"
                    with patch.dict(store.files, objects), self.assertRaises(ValueError):
                        RX["pull"](store, pool, bad, root, lambda: True,
                                   io.BytesIO(indexes[:-1] if fault == "disconnect" else indexes),
                                   lambda _: None, timeout=0 if fault == "timeout" else 40)
                    self.assertEqual(set(os.listdir(root)), expected)
            self.assertEqual((root / first["sha256"]).read_bytes(), data)
            self.assertEqual((root / result["sha256"]).read_bytes(), changed)

    def test_an_incomplete_or_invalid_signal_never_commits_a_file(self):
        store = Fake()
        job, data = make(P["CHUNK"] + 2, "cache")
        store.files[P["blob_name"](job, 0)] = data[:P["CHUNK"]]
        store.files[P["blob_name"](job, 1)] = data[P["CHUNK"]:]
        store.files[P["blob_name"](job)] = P["encode"](job["manifest"])
        for lines in (b"0\n", b"0\n0\ncommit\n", b"99\n1\ncommit\n", b"1\n0\n", b"0\n1\ncommit\n1\n",
                      b"00\n1\ncommit\n", b"-1\n0\ncommit\n", b"100\n1\ncommit\n"):
            with self.subTest(lines=lines), tempfile.TemporaryDirectory() as d, ThreadPoolExecutor(2) as pool:
                with self.assertRaises(ValueError):
                    RX["pull"](store, pool, job, Path(d), lambda: True, io.BytesIO(lines), lambda row: None)
                self.assertEqual(os.listdir(d), [])

    def test_readback_precedes_a_late_commit_but_the_cache_stays_invisible(self):
        store = Fake()
        job, data = make(500, "cache")
        store.files[P["blob_name"](job, 0)] = data
        store.files[P["blob_name"](job)] = P["encode"](job["manifest"])
        verified = threading.Event()
        def check(fd, n):
            result = RX["digest"](fd, n)
            verified.set()
            return result
        with tempfile.TemporaryDirectory() as d, ThreadPoolExecutor(2) as pool, \
                patch.dict(RX["pull"].__globals__, digest=check):
            path = Path(d) / P["sha"](data)
            class Stream(io.BytesIO):
                def readline(inner, n):
                    if inner.tell() > 0:
                        self.assertTrue(verified.wait(2))
                        self.assertFalse(path.exists())
                    return super().readline(n)
            result = RX["pull"](store, pool, job, Path(d), lambda: True,
                                Stream(b"0\ncommit\n"), lambda r: None)
            self.assertEqual(result["state"], "cached")
            self.assertEqual(path.read_bytes(), data)

    def test_missing_corrupt_uncommitted_expired_or_busy_never_publish(self):
        for failure in ("part", "missing", "commit", "manifest", "hash", "capacity", "expired", "busy"):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as d, ThreadPoolExecutor(2) as pool:
                store = Fake()
                job, data = make(306, "cache")
                if failure == "hash":
                    job["manifest"]["sha256"] = "b" * 64
                if failure == "expired":
                    job["sentMs"] -= 90000
                if failure != "missing":
                    store.files[P["blob_name"](job, 0)] = data if failure != "part" else os.urandom(306)
                if failure != "commit":
                    encoded = P["encode"](job["manifest"])
                    store.files[P["blob_name"](job)] = encoded if failure != "manifest" else b"[]"
                with patch.dict(RX["reserve"].__globals__, BUDGET=305 if failure == "capacity" else RX["BUDGET"]):
                    with self.assertRaises(ValueError):
                        RX["pull"](store, pool, job, Path(d), lambda: failure != "busy",
                                   io.BytesIO(b"0\ncommit\n"), lambda row: None, timeout=.12)
                self.assertEqual(os.listdir(d), [])

    def test_no_execution_path_or_client_selected_url(self):
        j, _ = make(50, "cache")
        for bad in ({"url": "https://other.invalid"}, {"first": True}, {"id": "../outside"},
                    {"mode": "activate"}, {"mode": "probe"}, {"first": -1}):
            with self.assertRaises(ValueError):
                P["validate"]({**j, **bad})
        for bad in ({"size": True}, {"size": 17 * P["CHUNK"]}, {"chunks": []},
                    {"service": "world-issues"}, {"service": "../outside"},
                    {"sha256": "X" * 64}, {"revision": "main"}, {"v": 2}):
            with self.assertRaises(ValueError):
                P["validate"]({**j, "manifest": {**j["manifest"], **bad}})
        with self.assertRaises(ValueError):
            P["Storage"]("https://outside", lambda: "")
        with self.assertRaises(ValueError):
            P["Storage"]("fakeworld", lambda: "").delete_probe("pieces/app/abc", "etag")

    def test_receipt_cannot_be_used_for_a_different_revision(self):
        store = Fake()
        job, _ = make(100, "cache")
        body = P["encode"]({"id": job["id"], "state": "accepted"}) + b"\n"
        body += P["encode"]({"id": job["id"], "state": "first", "index": 0,
                             "sha256": job["manifest"]["chunks"][0]}) + b"\n"
        body += P["encode"]({"id": job["id"], "state": "cached", "sha256": "0" * 64}) + b"\n"
        with self.assertRaises(ValueError):
            TX["read_replies"](io.BytesIO(body), job)
        with self.assertRaises(ValueError):
            TX["read_replies"](io.BytesIO(b"{}\n"), job)

    def test_registration_does_not_change_the_worker_or_grant_staging(self):
        store = Fake()
        future = "world-" + "a" * 57
        data = b"next campus"
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            scripts = root / "deployment/scripts"
            scripts.mkdir(parents=True)
            for file in [*DIR.glob("*.py"), DIR / "world-blob-pull.service.in"]:
                shutil.copyfile(file, scripts / file.name)
            config = root / "nginx-routing/production.json"
            config.parent.mkdir()
            inventory = json.loads((DIR.parents[1] / "nginx-routing/production.json").read_bytes())
            inventory["services"][future] = dict(mode="api", port=3042, unit=future + ".service",
                hostname=future + ".leikunx.com", staticRoot=f"/srv/world/services/{future}/dist/client")
            config.write_text(json.dumps(inventory))
            updated = runpy.run_path(str(scripts / "manage-blob-worker.py"))
            self.assertEqual(RUN["bundle"](store.account), updated["bundle"](store.account))
            sender = updated["SENDER"]
            self.assertIn(future, sender["SERVICES"])
            self.assertNotIn(future, sender["CONTROL"]["APPROVED"])
            with self.assertRaises(ValueError):
                sender["CONTROL"]["RX"]["Target"](future)
            job = sender["new_job"]("cache", future, "2" * 40, data)
            cache = root / "cache"
            cache.mkdir()
            # Use the original relay and worker, with only the workstation upgraded.
            with worker(store, cache, sender):
                row = sender["transfer"](store, job, data, 4, "pipeline")
            self.assertEqual(row["guest"]["service"], future)
            self.assertEqual((cache / P["sha"](data)).read_bytes(), data)
            bound = sender["new_job"]("cache", future, "2" * 40, bytes(P["LIMIT"]))
            bound["sentMs"] = 10**13 - 1
            plan = P["encode"](bound) + b"\n"
            self.assertLessEqual(len(plan), 3072)
            self.assertLessEqual(len(plan + b"".join(f"{n}\n".encode() for n in range(32)) +
                                     b"commit\n"), 4096)

    def test_unregistered_owner_cannot_start_a_send(self):
        data = b"test"
        for value in ("world-issues", "world-next-campus", "world-xmu-previous"):
            with self.subTest(value=value):
                with self.assertRaisesRegex(ValueError, "registered"):
                    TX["new_job"]("cache", value, "a" * 40, data)
                args = SimpleNamespace(service=value)
                with patch.dict(TX["run"].__globals__, environment=Mock(side_effect=AssertionError)), \
                        self.assertRaisesRegex(ValueError, "registered"):
                    TX["run"](args, True, ())
                job = TX["new_job"]("cache", SERVICE, "a" * 40, data)
                job["manifest"]["service"] = value
                with self.assertRaises(ValueError):
                    TX["transfer"](None, job, data, 1, "pipeline")
        job = TX["new_job"]("cache", SERVICE, "a" * 40, data)
        for value in ("other", "world-", "world-x/y", "world-previous-previous", "world-a--b",
                      "world-.test", "world-ABC", "world-z-", "world-1\n", "world-Ａ", "world-a_b",
                      "world-" + "a"*58, 1, None, [], {}, "world-issues"):
            with self.subTest(name=value), self.assertRaisesRegex(ValueError, "Unsupported"):
                P["validate"]({**job, "manifest": {**job["manifest"], "service": value}})

    def test_bad_inventory_is_never_an_open_fallback(self):
        parse = A["OWNERS"]["owners"]
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            file = root / "nginx-routing/production.json"
            file.parent.mkdir()
            with self.assertRaises(FileNotFoundError):
                parse(root)
            file.write_text('{"root": "a", "root": "b"}')
            with self.assertRaisesRegex(ValueError, "Duplicate"):
                parse(root)
            original = json.loads((DIR.parents[1] / "nginx-routing/production.json").read_bytes())
            for bad in (dict(port=3022), dict(port=True), dict(port=65536), dict(mode="frontend"),
                        dict(hostname="world-xmu.leikunx.com"), dict(staticRoot="/tmp"), dict(unit="bad")):
                rows = original["services"]
                file.write_text(json.dumps({**original, "services": {**rows, SERVICE: {**rows[SERVICE], **bad}}}))
                with self.assertRaises(ValueError):
                    parse(root)
            for alias in (dict(service=SERVICE, hostname=SERVICE + ".leikunx.com"),
                          dict(service="unknown", hostname="world-help.leikunx.com")):
                file.write_text(json.dumps({**original, "frontends": [alias]}))
                with self.assertRaises(ValueError):
                    parse(root)

    def test_service_list_and_azure_scope(self):
        names = json.loads((DIR.parents[1] / "nginx-routing/production.json").read_bytes())["services"]
        self.assertEqual(set(TX["SERVICES"]), set(names))
        account = "exampleaccount"
        props = {"name": account, "location": "southeastasia", "provisioningState": "Succeeded",
                 "tags": {"worldPurpose": A["TAG"]}, "kind": "StorageV2", "sku": {"name": "Standard_LRS"},
                 "allowBlobPublicAccess": False, "allowSharedKeyAccess": False, "enableHttpsTrafficOnly": True,
                 "minimumTlsVersion": "TLS1_2", "id": "the-store",
                 "primaryEndpoints": {"blob": "https://exampleaccount.blob.core.windows.net/"}}
        self.assertEqual(A["check_account"](props, account, "southeastasia"), "the-store")
        for bad in (dict(location="eastasia"), dict(allowSharedKeyAccess=True), dict(allowBlobPublicAccess=True),
                    dict(enableHttpsTrafficOnly=False), dict(tags={}), dict(primaryEndpoints={"blob": "other"})):
            with self.assertRaises(ValueError):
                A["check_account"]({**props, **bad}, account, "southeastasia")

    def test_worker_installer_is_versioned_and_does_not_touch_game_services(self):
        account = "exampleaccount"
        version, files = RUN["bundle"](account)
        self.assertEqual(len(version), 64)
        unit = files[RUN["UNIT"]]
        for line in (b"DynamicUser=yes", b"NoNewPrivileges=yes", b"ProtectSystem=strict",
                     b"CPUWeight=idle", b"CPUQuota=20%", b"CPUQuotaPeriodSec=1s",
                     b"InaccessiblePaths=-/srv/world -/etc/nginx"):
            self.assertIn(line, unit)
        for operation, previous, restore in (("install", "none", None), ("status", None, None),
                                             ("restore", "b" * 64, "a" * 64)):
            text, _ = RUN["script"](operation, account, previous, restore)
            subprocess.run(["bash", "-n"], input=text.encode("ascii"), check=True)
            self.assertNotIn("restart nginx", text)
            self.assertNotIn("restart world-xmu", text)
        with self.assertRaises(ValueError):
            RUN["script"]("install", account, version)

    def test_cache_only_uses_banked_idle_time_and_sustains_three_percent(self):
        with patch.object(time, "monotonic", side_effect=[0, 10, 10.2, 10.4, 11, 12, 13]), \
                patch.object(time, "process_time", side_effect=[0, .01, .18, .255, .255, .255, .29]):
            share = RX["Share"]()
            self.assertTrue(share.available())
            self.assertAlmostEqual(share.credit, .2)
            self.assertTrue(share.available())
            self.assertFalse(share.available())
            self.assertFalse(share.available())
            self.assertTrue(share.available())
            self.assertAlmostEqual(share.credit, .015)
            self.assertTrue(share.available())
            self.assertAlmostEqual(share.credit, .01)

    def test_closed_idle_connection_is_retried_only_on_blob_reads(self):
        store = P["Storage"]("exampleaccount", lambda: "")
        with patch.object(store, "request", side_effect=[ConnectionResetError(), (200, {}, b"abc")]) as call:
            self.assertEqual(store.get("test", 3), b"abc")
            self.assertEqual(call.call_count, 2)
        with patch.object(store, "request", side_effect=ConnectionResetError()) as call:
            with self.assertRaises(ConnectionResetError):
                store.put("test", b"abc", unique=True)
            self.assertEqual(call.call_count, 1)

    def test_stale_blob_connections_are_discarded_on_use_without_keepalive_traffic(self):
        store = P["Storage"]("exampleaccount", lambda: "")
        old, fresh = Mock(), Mock()
        with patch.object(time, "monotonic", side_effect=[3, 32, 62]), \
                patch.object(P["http"].client, "HTTPSConnection", side_effect=[old, fresh]) as opens:
            self.assertIs(store.connection("blob"), old)
            self.assertIs(store.connection("blob"), old)
            old.close.assert_not_called()
            self.assertIs(store.connection("blob"), fresh)
            old.close.assert_called_once()
            self.assertEqual(opens.call_count, 2)
            self.assertEqual(store.expired_connections, 1)
            old.request.assert_not_called()
            fresh.request.assert_not_called()

    def test_tls_eof_retries_one_get_with_fresh_tls_but_never_a_certificate_failure(self):
        for error in (ssl.SSLEOFError, ssl.SSLZeroReturnError):
            store = P["Storage"]("exampleaccount", lambda: "")
            old, fresh = Mock(), Mock()
            old.request.side_effect = error()
            reply = fresh.getresponse.return_value
            reply.status, reply.headers, reply.read.return_value = 200, {}, b"abc"
            with patch.object(P["http"].client, "HTTPSConnection", side_effect=[old, fresh]):
                self.assertEqual(store.get("test", 3), b"abc")
                self.assertEqual(store.read_retries, 1)
                old.close.assert_called_once()
                self.assertEqual(fresh.request.call_args.args[:2],
                                 ("GET", "/world-artifacts/v1/test"))
        for error, count in [(ssl.SSLEOFError, 2), (ssl.SSLCertVerificationError, 1),
                             (ssl.SSLError, 1), (P["HTTPError"](403), 1)]:
            store = P["Storage"]("exampleaccount", lambda: "")
            with patch.object(store, "request", side_effect=error) as req:
                with self.assertRaises(error if isinstance(error, type) else type(error)):
                    store.get("test", 3)
                self.assertEqual(req.call_count, count)

    def test_storage_disconnect_is_reported_without_echoing_untrusted_details(self):
        job, _ = make(10, "cache")
        for reason in ["SSLEOFError", "untrusted-data"]:
            line = P["encode"](dict(state="rejected", reason=reason)) + b"\n"
            with self.assertRaisesRegex(ValueError, "storage connection" if reason == "SSLEOFError"
                                        else "Worker rejected") as error:
                TX["read_replies"](io.BytesIO(line), job)
            self.assertNotIn(reason, str(error.exception))

    def test_publisher_retry_is_bounded_conditional_and_checks_lost_put_ownership(self):
        publisher = TX["Publisher"]("exampleaccount", lambda: "")
        name = "probes/" + "b" * 32 + "/0000"
        meta = {"x-ms-meta-worldattempt": publisher.owner, "x-ms-meta-sha256": P["sha"](b"abc"),
                "Content-Length": "3", "ETag": "exact"}
        parent = TX["P"]["Storage"]
        with patch.object(parent, "request", side_effect=[TimeoutError(), (200, meta, b"")]) as client:
            self.assertEqual(publisher.put(name, b"abc", unique=True), ("exact", True))
            self.assertEqual([c.args[1] for c in client.call_args_list], ["PUT", "HEAD"])
            self.assertEqual(client.call_args_list[0].kwargs["headers"]["x-ms-meta-worldattempt"], publisher.owner)
        with patch.object(parent, "request", side_effect=[ssl.SSLEOFError(), (404, {}, b""),
                          (201, meta, b"")]) as client:
            self.assertEqual(publisher.put(name, b"abc", unique=True), ("exact", True))
            self.assertEqual([c.args[1] for c in client.call_args_list], ["PUT", "HEAD", "PUT"])
            self.assertEqual(client.call_args_list[2].kwargs["headers"]["If-None-Match"], "*")
        with patch.object(parent, "request", side_effect=TimeoutError()) as client:
            with self.assertRaises(TimeoutError):
                publisher.put(name, b"abc", unique=True)
            self.assertEqual(client.call_count, 2)
        with patch.object(parent, "request", side_effect=[TimeoutError(), (200, {}, b"")]):
            with self.assertRaisesRegex(ValueError, "belong"):
                publisher.put(name, b"abc", unique=True)

    def test_report_requires_distinct_complete_trials_and_real_overlap(self):
        runs = []
        version = RUN["bundle"]("store")[0]
        for batch, style in enumerate(["ready", "ready", "pipeline", "pipeline"]):
            rows = [dict(state="started", mode="probe", revision="0" * 40, trials=5,
                         style=style, service=SERVICE, streams=4, region="region", account="store",
                         control="ssh", worker=version, preflightSeconds=batch+1)]
            for i in range(5):
                ix = batch * 5 + i
                request = dict(id=f"{ix:032x}", sha256=f"{ix:064x}", bytes=P["PROBE"])
                fields = dict(request, service=SERVICE, revision="0" * 40)
                guest = dict(fields, state="verified", firstSeconds=.1, pullSeconds=.23,
                             overlapObserved=style == "pipeline")
                rows.append(dict(request, state="sending"))
                sent = 1 if style == "pipeline" else 5
                rows.append(dict(fields, state="receipt", style=style, streams=4, guest=guest,
                                 uploadedBytes=P["PROBE"], reusedBytes=0, uploadSeconds=5, tailSeconds=.5,
                                 triggerToReceiptSeconds=5.5 - sent, firstSignalSeconds=sent,
                                 lastPartSeconds=4.9, lastDataToReceiptSeconds=.6, totalSeconds=5.5,
                                 overlapObserved=style == "pipeline", firstWriteAckSeconds=2.2,
                                 requestsAfterAck=4, withinTen=True, withinOne=True))
            rows.append(dict(state="confirmed", count=5, allWithinLimit=True))
            runs.append(rows)
        result = REPORT["report"](runs)
        self.assertTrue(result["qualified"])
        old = RUN["bundle"]("store", legacy=True)[0]
        with patch.dict(os.environ, WORLD_BLOB_WORKER_VERSION=old), ExitStack() as stack:
            with self.assertRaisesRegex(ValueError, "different worker"):
                REPORT["report"](runs)
            for batch in runs:
                stack.enter_context(patch.dict(batch[0], worker=old))
            self.assertTrue(REPORT["report"](runs)["qualified"])
            with patch.dict(runs[-1][0], worker=version), self.assertRaises(ValueError):
                REPORT["report"](runs)
        self.assertEqual(result["pipeline"]["overlaps"], 10)
        self.assertEqual(result["preflightSeconds"], dict(mean=2.5, slowest=4))
        with patch.dict(runs[0][0], worker="c"*64), self.assertRaisesRegex(ValueError, "different worker"):
            REPORT["report"](runs)
        with patch.dict(runs[0][2], lastDataToReceiptSeconds=.01), self.assertRaisesRegex(ValueError, "timing"):
            REPORT["report"](runs)
        for batch in [runs[0], runs[1][:-1]]:
            with self.assertRaises(ValueError):
                REPORT["report"]([runs[0], batch, *runs[2:]])
        with patch.dict(runs[3][4], reusedBytes=1), self.assertRaises(ValueError):
            REPORT["report"](runs)
        with patch.dict(runs[0][2], withinOne=False, totalSeconds=6.1, tailSeconds=1.1,
                        triggerToReceiptSeconds=1.1, lastDataToReceiptSeconds=1.2), \
                patch.dict(runs[0][-1], allWithinLimit=False):
            self.assertFalse(REPORT["report"](runs)["qualified"])
        for receipt in runs[-1][2:-1:2]:
            receipt["overlapObserved"] = False
        self.assertFalse(REPORT["report"](runs)["qualified"])


if __name__ == "__main__":
    unittest.main()
