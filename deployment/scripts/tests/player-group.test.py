"""Offline checks for the private Siming invitation publisher. No real group data."""
from base64 import b64decode
from pathlib import Path
import os
import runpy
import tempfile
import time
import unittest

HERE = Path(__file__).resolve().parents[1]
P = runpy.run_path(str(HERE / "player-group.py"))
G = runpy.run_path(str(HERE / "player-group-guest.py"))
PNG = b64decode("iVBORw0KGgoAAAANSUhEUgAAAYAAAAGAAQAAAACMvIgSAAAAKUlEQVR4nO3BAQEAAAABINNNN0SVBgAAAAAAAAAAAAAAAAAAAAAA4MoACysAgcCIwnsAAAAASUVORK5CYII=")


class Invitation(unittest.TestCase):
    def setUp(self):
        self.now = int(time.time() * 1000)
        self.deadline = self.now + 3600000
        self.data = P["payload"](PNG, self.deadline)
        self.digest = P["checksum"](self.data)
        self.job = dict(revision="1"*40, digest=self.digest, size=len(self.data),
                        expires=self.deadline, expected="none", site="2"*64)

    def test_image_and_expiry(self):
        self.assertEqual(self.data, str(self.deadline).encode() + b"\n" + PNG)
        for value in (self.now, self.now + 8 * 86400000):
            with self.assertRaises(ValueError):
                P["payload"](PNG, value)
        for value in (PNG[:-2], PNG + b"extra", PNG[:24]+b"\x08"+PNG[25:],
                      PNG[:42]+b"\x00"+PNG[43:], PNG + bytes(65536)):
            with self.assertRaises(ValueError):
                P["payload"](value, self.deadline)

    def test_pins_and_delivery(self):
        text = P["command"](self.job)
        self.assertNotIn(PNG.hex(), text)
        self.assertIn("CPUQuota=3%", text)
        self.assertIn("NoNewPrivileges=yes", text)
        self.assertIn("/run/lock/world-xmu-deploy", text)
        self.assertNotIn("restart", text)
        for key in ("revision", "digest", "expected", "site"):
            with self.assertRaises(ValueError):
                P["command"](dict(self.job, **{key: "../wrong"}))

    def test_fixed_destination_no_overwrite_on_mismatch(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            code = d / "player-group.bin"
            extra = d / "other"
            extra.write_bytes(b"preserve")
            source = d / self.digest
            source.write_bytes(self.data)
            source.chmod(0o600)
            fd = os.open(d, os.O_RDONLY | os.O_DIRECTORY)
            self.addCleanup(os.close, fd)
            code.symlink_to(extra)
            with self.assertRaises((ValueError, OSError)):
                G["install"](fd, fd, self.job)
            code.unlink()
            with self.assertRaises(ValueError):
                G["install"](fd, fd, dict(self.job, expected="0"*64))
            source.write_bytes(self.data[:-1]+b"!")
            with self.assertRaises(ValueError):
                G["install"](fd, fd, self.job)
            self.assertFalse(code.exists())
            source.write_bytes(self.data)
            G["install"](fd, fd, self.job)
            self.assertEqual(self.data, code.read_bytes())
            with self.assertRaises(ValueError):
                G["install"](fd, fd, self.job)
            new = P["payload"](PNG, self.deadline + 1)
            digest = P["checksum"](new)
            source = d / digest
            source.write_bytes(new)
            source.chmod(0o600)
            G["install"](fd, fd, dict(self.job, digest=digest, expected=self.digest,
                                       expires=self.deadline + 1))
            self.assertEqual(new, code.read_bytes())
            self.assertEqual(b"preserve", extra.read_bytes())
            self.assertFalse(list(d.glob(".player-group-*")))


if __name__ == "__main__":
    unittest.main()
