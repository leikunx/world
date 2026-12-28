"""Runs only in temporary homes. Invoke with Python 3.9+ and Pillow >= 9.1."""
from datetime import datetime
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from uuid import UUID

from PIL import Image, ImageDraw, ImageStat

SOURCE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SOURCE / "scripts"))
import install
import preview


class TemporaryHome(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="Orca 测试 ")
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name).resolve()
        self.codex = self.home / ".codex"
        self.rules = self.codex / "AGENTS.md"
        self.target = self.home / ".agents/skills" / install.NAME
        self.thread = "018cc251-f400-7000-8000-000000000001"
        env = patch.dict(os.environ, HOME=str(self.home), USERPROFILE=str(self.home),
                         CODEX_HOME=str(self.codex), CODEX_THREAD_ID=self.thread)
        env.start()
        self.addCleanup(env.stop)

    def cli(self, script, *args, cwd=None, fail=False):
        result = subprocess.run([sys.executable, "-B", script, *map(str, args)],
                                cwd=cwd or self.home, capture_output=True, timeout=35)
        if fail:
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(result.stdout, b"")
            return result.stderr.decode()
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.decode().strip()


class InstallerTests(TemporaryHome):
    def test_install_update_and_remove_preserve_unrelated_bytes(self):
        source = self.home / "checkout" / install.NAME
        shutil.copytree(SOURCE, source)
        script = source / "scripts/install.py"
        self.codex.mkdir()
        original = "用户指令\r\n保留末行".encode()
        self.rules.write_bytes(original)
        self.cli(script, "--check", fail=True)
        self.assertEqual(self.rules.read_bytes(), original)
        self.cli(script)
        first = self.rules.read_bytes()
        self.cli(script)
        self.assertEqual(self.rules.read_bytes(), first)
        self.assertTrue(first.startswith(original))
        self.cli(script, "--check")
        extra = "\n用户追加内容".encode()
        self.rules.write_bytes(first + extra)
        skill = source / "SKILL.md"
        skill.write_bytes(skill.read_bytes() + b"\nupdate\n")
        self.cli(script, "--check", fail=True)
        self.cli(script)
        self.assertEqual((self.target / "SKILL.md").read_bytes(), skill.read_bytes())
        self.cli(script, "--uninstall")
        self.assertEqual(self.rules.read_bytes(), original + extra)
        self.assertFalse(self.target.exists())
        self.cli(script, "--uninstall")

    def test_override_and_locally_modified_snapshot(self):
        self.codex.mkdir()
        override = self.codex / "AGENTS.override.md"
        override.write_bytes(b"personal")
        install.run()
        self.assertFalse(self.rules.exists())
        self.assertGreater(override.stat().st_size, 8)
        local = self.target / "scripts/preview.py"
        local.write_bytes(b"local edits")
        with self.assertRaises(ValueError):
            install.run(uninstall=True)
        self.assertEqual(local.read_bytes(), b"local edits")

    def test_unmanaged_directory_and_failed_install(self):
        self.target.mkdir(parents=True)
        with self.assertRaises(ValueError):
            install.run()
        self.target.rmdir()
        with patch.object(install, "write_rule", side_effect=OSError("write error")):
            with self.assertRaises(OSError):
                install.run()
        self.assertFalse(self.target.exists())
        self.assertFalse(self.rules.exists())
        install.run()
        install.run(uninstall=True)
        self.assertFalse(self.rules.exists())


class BotTests(TemporaryHome):
    def setUp(self):
        super().setUp()
        install.run()
        self.script = self.target / "scripts/preview.py"
        self.a, self.b = (self.home / ".orca/bots" / name for name in ("north", "south"))
        for bot in (self.a, self.b):
            bot.mkdir(parents=True)
            (bot / "bot.json").write_text(json.dumps({"id": bot.name}))
        self.frame = self.home / "测试 image.png"
        scene = Image.new("RGB", (1080, 648), (25, 80, 111))
        draw = ImageDraw.Draw(scene)
        for x in range(0, 1080, 27):
            draw.line((x, 0, x, 648), fill=(180, 201, 133), width=3)
        draw.rectangle((301, 157, 700, 356), fill=(193, 36, 71))
        scene.save(self.frame)
        date = datetime.fromtimestamp(int(UUID(self.thread).hex[:12], 16) / 1000)
        self.log = self.codex / "sessions" / date.strftime("%Y/%m/%d") / (
            "rollout-local-" + self.thread + ".jsonl")
        self.log.parent.mkdir(parents=True)
        self.header = self.row("session_meta", id=self.thread, cwd=str(self.a),
                               originator="orca_desktop")

    @staticmethod
    def row(kind, **payload):
        obj = {"timestamp": "2000-01-01T00:00:00.000Z", "ordinal": 1,
               "type": kind, "payload": payload}
        return (json.dumps(obj, separators=(",", ":")) + "\n").encode()

    def shot(self, *args, bot=None):
        output = Path(self.cli(self.script, self.frame, *args, cwd=bot or self.a))
        self.assertTrue(output.is_absolute())
        self.assertEqual(output.suffix, ".jpg")
        self.assertEqual(output.parent, (bot or self.a) / ".codex/preview-cache")
        return output

    def test_local_cache_crop_and_native_detail(self):
        original = self.frame.read_bytes()
        full = self.shot()
        self.assertEqual(full, self.shot())
        self.assertNotEqual(full, self.shot(bot=self.b))
        self.assertLessEqual(full.stat().st_size, 128_000)
        with Image.open(full) as image:
            self.assertEqual(image.size, (1080, 648))
        detail = self.shot("--detail")
        self.assertLessEqual(detail.stat().st_size, 192_000)
        self.assertNotEqual(detail, full)
        crop = self.shot("--crop", 301, 157, 400, 200)
        with Image.open(crop) as image:
            self.assertEqual(image.size, (400, 200))
            mean = ImageStat.Stat(image).mean
            self.assertLess(max(abs(x - y) for x, y in zip(mean, (193, 36, 71))), 4)
        self.assertEqual(original, self.frame.read_bytes())

    def test_private_bad_inputs_and_ordinary_directory_produce_no_path(self):
        private = self.home / "visit-PRIVATE.png"
        shutil.copyfile(self.frame, private)
        self.cli(self.script, private, cwd=self.a, fail=True)
        self.cli(self.script, self.frame, cwd=self.home, fail=True)
        for crop in [(0, -1, 24, 30), (10, 10, 0, 5), (1078, 0, 3, 2)]:
            self.cli(self.script, self.frame, "--crop", *crop, cwd=self.a, fail=True)
        self.frame.write_bytes(b"invalid")
        self.cli(self.script, self.frame, cwd=self.a, fail=True)
        self.assertEqual(list(self.a.rglob("*.jpg")), [])

    def test_isolation_and_reset_after_compaction(self):
        event = self.row("event_msg", type="token_count",
                         info={"last_token_usage": {"input_tokens": 84000},
                               "model_context_window": 258400})
        row = self.row("response_item", type="custom_tool_call_output",
                       output=[{"type": "input_image", "image_url": "x" * 1024}])
        self.log.write_bytes(self.header + row * 140 + event)
        self.assertIsNone(preview.thread_usage(self.b))
        usage = preview.thread_usage(self.a)
        self.assertEqual(usage, (140 * len(row), 174400, 643))
        self.assertLess(preview.budget(usage, False), preview.NORMAL_LIMIT)
        with self.log.open("ab") as f:
            f.write(row * 28000)
        self.cli(self.script, self.frame, cwd=self.a, fail=True)
        self.assertTrue(self.shot(bot=self.b).exists())
        compact = self.row("compacted", message="summary", replacement_history=[])
        with self.log.open("ab") as f:
            f.write(compact + event + b'{"unfinished":')
        self.assertEqual(preview.thread_usage(self.a), (len(compact), 174400, 1250))
        self.assertTrue(self.shot().exists())
        self.log.write_bytes(self.header.replace(b"orca_desktop", b"terminal") + row)
        self.assertIsNone(preview.thread_usage(self.a))

    def test_both_encoders_and_system_fallback(self):
        encoders = [preview.encode_pillow]
        if os.access(preview.SIPS, os.X_OK):
            encoders.append(preview.encode_mac)
        with patch.object(preview, "CJPEG", None):
            for encode in encoders:
                with self.subTest(encode=encode.__name__):
                    jpeg = self.home / (encode.__name__ + ".jpg")
                    encode(self.frame, jpeg, [301, 157, 117, 99], True, 40000)
                    self.assertTrue(preview.jpeg_ok(jpeg, 40000))
                    with Image.open(jpeg) as image:
                        self.assertEqual(image.size, (117, 99))


if __name__ == "__main__":
    unittest.main()
