"""Keep a real temporary filesystem and concurrent workers, with no VM calls."""
from contextlib import redirect_stdout
import hashlib
import io
import json
from pathlib import Path
import runpy
import tempfile
from threading import Event
from types import SimpleNamespace
import unittest
from unittest.mock import patch

BUILD = runpy.run_path(str(Path(__file__).resolve().parents[1] / "siming-build.py"))
OLD, NEW = "a" * 40, "b" * 40
DATA = b"candidate"
DIGEST = hashlib.sha256(DATA).hexdigest()


class Handoff(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        root = Path(folder.name).resolve()
        old = root / "previous"
        old.mkdir()
        (old / "version.json").write_text(json.dumps({"commitId": OLD}))
        (old / "package.json").write_text(json.dumps({"name": "world-xmu"}))
        self.path = root / "package" / f"world-xmu-{NEW}.tar.gz"
        self.args = SimpleNamespace(build_from=old, archive=self.path, previous=OLD, revision=NEW)
        self.addCleanup(lambda: self.assertEqual(json.loads((old / "version.json").read_text())["commitId"], OLD))

    def exercise(self, failure=""):
        started, release = Event(), Event()

        def run(command, log, **kwargs):
            if log.name == "package.log":
                self.assertIn("--pipeline", command)
                if failure == "early":
                    raise RuntimeError("early")
                path = self.args.archive
                path.write_bytes(DATA)
                path.with_name(path.name + ".sha256").write_text(f"{DIGEST}  {path.name}\n")
            if log.name == "browser.log":
                started.set()
            if failure == "early":
                return
            self.assertTrue(release.wait(5), "Local test could not overlap the cache operation")
            if log.name == failure:
                raise RuntimeError(failure)

        def replay(path, baseline, revision, folder):
            self.assertEqual(path.read_bytes(), DATA)
            folder.mkdir()
            return DIGEST

        with patch.dict(BUILD["checked"].__globals__, checked=run, replay=replay), redirect_stdout(io.StringIO()):
            with BUILD["candidate"](self.args) as gate:
                try:
                    self.assertTrue(started.wait(5))
                    gate(wait=False)
                    self.assertFalse(self.path.exists())
                    if failure == "tamper":
                        self.args.archive.write_bytes(b"changed")
                finally:
                    release.set()
                if failure == "transport":
                    raise RuntimeError("transport")
                gate(wait=True)
                self.assertEqual(self.args.archive, self.path)
                self.assertEqual(self.path.read_bytes(), DATA)

    def test_pending_bytes_overlap_checks_and_success_publishes_once(self):
        self.exercise()
        self.assertEqual(self.path.read_bytes(), DATA)
        with self.assertRaisesRegex(ValueError, "new, external"):
            self.exercise()
        self.assertEqual(self.path.read_bytes(), DATA)

    def test_keep_verified_bytes_for_reconciliation_on_interruption(self):
        with self.assertRaisesRegex(RuntimeError, "transport"):
            self.exercise("transport")
        self.assertEqual(self.path.read_bytes(), DATA)

    def test_failed_checks_discard_the_private_candidate(self):
        for fault in ("early", "package.log", "browser.log", "receiver.log", "tamper"):
            with self.subTest(fault=fault):
                self.path = self.path.parent.parent / fault / self.path.name
                self.args.archive = self.path
                with self.assertRaises((ValueError, RuntimeError)):
                    self.exercise(fault)
                self.assertFalse(self.path.exists())
                self.assertFalse((self.path.parent / "candidate").exists())
                self.assertTrue((self.path.parent / "checks").is_dir())


if __name__ == "__main__":
    unittest.main()
