"""Run with the workstation Python used by deploy-blob.py."""
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "send-blob.py"
sender = runpy.run_path(str(SCRIPT))
control = sender["A"]["CONTROL"]


class Workstation(unittest.TestCase):
    def test_exclusion_and_release(self):
        for name in ("command_slot", "transfer_slot"):
            slot = control[name] if name in control else sender[name]
            code = f"""
import runpy
s = runpy.run_path({str(SCRIPT)!r})
slot = s['A']['CONTROL'].get('{name}') or s['{name}']
try:
    with slot():
        pass
except RuntimeError:
    raise SystemExit(42)
"""
            cmd = [sys.executable, "-IB", "-c", code]
            with self.subTest(slot=name), tempfile.TemporaryDirectory() as build:
                environments = [os.environ]
                if sys.platform == "darwin":
                    # A build can export a private scratch directory to its children.
                    environments.append(dict(os.environ, TMPDIR=build, TEMP=build, TMP=build))
                for env in environments:
                    with slot():
                        self.assertEqual(subprocess.run(cmd, timeout=15, env=env).returncode, 42)
                    self.assertEqual(subprocess.run(cmd, timeout=15, env=env).returncode, 0)

    def test_private_journal(self):
        open_fd = control["journal_fd"]
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "release.jsonl"
            with os.fdopen(open_fd(path, "new"), "wb") as f:
                f.write(b"one\n")
            with self.assertRaises(Exception):
                os.close(open_fd(path, "new"))
            with os.fdopen(open_fd(path, "append"), "ab") as f:
                f.write(b"two\n")
            with os.fdopen(open_fd(path, "read"), "rb") as f:
                self.assertEqual(f.read(), b"one\ntwo\n")
            (Path(root) / "alias").hardlink_to(path)
            with self.assertRaises(ValueError):
                os.close(open_fd(path, "read"))


if __name__ == "__main__":
    unittest.main()
