"""Unit checks plus an optional offline CPU smoke test when BLENDER is set."""

import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
import wave
from fractions import Fraction
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
S = HERE.parent / "scripts"
sys.path.insert(0, str(S))
import check_timeline
import video
import video_batch as batch


class Planning(unittest.TestCase):
    def test_partial_ranges(self):
        self.assertEqual(batch.indices("7,5-7,9", 5, 9), [5, 6, 7, 9])
        self.assertEqual(batch.ranges([8, 7, 6, 7, 10]), "6-8,10")
        for bad in ["", "4", "5,10", "6-5", "5,", "ALL", "1-999999999"]:
            with self.assertRaises(ValueError):
                batch.indices(bad, 5, 9)

    def test_weight_remaining_time_by_camera(self):
        settings = {"cameras": [[5, "open"], [8, "end"]]}
        valid = [
            {"camera": "open", "seconds": 5, "bytes": 20},
            {"camera": "end", "seconds": 1, "bytes": 10},
        ]
        result = batch.forecast(settings, valid, [6, 7, 9])
        self.assertEqual(result["remaining_seconds"], 11)
        self.assertEqual(result["remaining_png_bytes_at_sample_mean"], 50)
        valid.append({"camera": "open", "seconds": 3, "bytes": 10})
        result = batch.forecast(settings, valid, [6, 7, 9])
        self.assertEqual(result["remaining_seconds_at_sample_extremes"], [7, 11])
        self.assertEqual(result["remaining_seconds"], 9)
        self.assertEqual(result["remaining_by_camera"], {"open": 2, "end": 1})
        self.assertEqual(
            batch.forecast(settings, valid[:1], [9])["unsampled_cameras"], ["end"]
        )

    def test_timeline(self):
        route = {
            "fps": "30000/1001",
            "shots": [
                {"start": 1, "end": 3, "id": "a"},
                {"start": 4, "end": 4, "id": "b"},
            ],
        }
        rows = [
            {
                "Output frame": str(n),
                "Take": "a" if n <= 3 else "b",
                "Input dimensions": "320x180",
                "Source": "Blender Cycles",
                "First view": str(n),
                "Second view": "",
            }
            for n in range(1, 5)
        ]
        rows[1].update(
            {"Source": "Reprojection", "First view": "1", "Second view": "3"}
        )
        self.assertEqual(check_timeline.check(route, rows)["reconstructed"], 1)
        with self.assertRaises(ValueError):
            check_timeline.check(route, rows, True)
        for broken in [
            {"Second view": "4"},
            {"Take": "b"},
            {"Output frame": "1"},
            {"Input dimensions": "120x60"},
        ]:
            with self.assertRaises(ValueError):
                check_timeline.check(route, [rows[0], {**rows[1], **broken}, *rows[2:]])

    def test_corrupt_receipt(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            settings = {"first": 1, "last": 3, "cameras": [[1, "cam"]]}
            job = {"settings": settings, "version": batch.fingerprint(settings)}
            batch.write_json(root / "batch.json", job)
            frame = batch.frame_dir(root, 1)
            frame.mkdir(parents=True)
            (frame / "frame.png").write_bytes(b"test")
            batch.write_json(
                frame / "receipt.json",
                {
                    "frame": 1,
                    "camera": "cam",
                    "version": job["version"],
                    "sha256": batch.sha(frame / "frame.png"),
                    "bytes": 4,
                    "seconds": 1,
                },
            )
            self.assertEqual(video.status(root, 2)["missing"], "2-3")
            self.assertEqual(video.status(root, 18)["estimated_compute_cost"], 0.01)
            entry = batch.receipt(root, job, 1)
            sink = io.BytesIO()
            video.stream_frame(root, entry, sink)
            self.assertEqual(sink.getvalue(), b"test")
            (frame / "frame.png").write_bytes(b"fail")
            with self.assertRaisesRegex(ValueError, "changed after preflight"):
                video.stream_frame(root, entry, io.BytesIO())
            report = video.status(root)
            self.assertIn(1, report["conflicts"])
            self.assertEqual(report["verified"], 0)
            with self.assertRaises(ValueError):
                video.encode(root, root / "bad.mp4")
            self.assertFalse((root / "bad.mp4").exists())


@unittest.skipUnless(
    os.environ.get("BLENDER"), "Set BLENDER for a real end-to-end test"
)
class BlenderFlight(unittest.TestCase):
    def execute(self, *cmd, fail=False):
        result = subprocess.run(
            [str(c) for c in cmd],
            cwd=self.root,
            check=False,
            capture_output=True,
            text=True,
            timeout=150,
            encoding="utf-8",
            errors="replace",
        )
        self.assertEqual(
            result.returncode == 0, not fail, (result.stdout + result.stderr)[-1800:]
        )
        return result.stdout + result.stderr

    def blend(self, file, script, *args, fail=False):
        return self.execute(
            os.environ["BLENDER"],
            "-b",
            "--factory-startup",
            "--disable-autoexec",
            *([file] if file else []),
            "--python-exit-code",
            "1",
            "-P",
            S / script,
            "--",
            *args,
            fail=fail,
        )

    def read(self, name):
        return json.loads((self.root / name).read_text(encoding="utf-8"))

    def test_end_to_end(self):
        with tempfile.TemporaryDirectory(prefix="video test ") as tmp:
            self.root = Path(tmp)
            self.exercise()

    def check_sound_edit(self, out):
        # A copied video track may have lost chapter labels even when its images match.
        chaptered = self.root / "chaptered.mp4"
        silent = self.root / "silent.mp4"
        meta = self.root / "cue.txt"
        meta.write_text(
            ";FFMETADATA1\n[CHAPTER]\nTIMEBASE=1/24\nSTART=0\nEND=8\ntitle=Library — East Wing\n",
            encoding="utf-8",
        )
        ff = video.ffmpeg()
        self.execute(
            ff,
            "-nostdin",
            "-n",
            "-i",
            out,
            "-i",
            meta,
            "-map",
            "0:v:0",
            "-map_chapters",
            1,
            "-c:v",
            "copy",
            chaptered,
        )
        self.execute(
            ff,
            "-nostdin",
            "-n",
            "-i",
            chaptered,
            "-map",
            "0:v:0",
            "-map_metadata",
            0,
            "-map_chapters",
            0,
            "-c:v",
            "copy",
            silent,
        )
        result = video.verify(silent, 8, 24, [192, 108], "none", copy_of=chaptered)
        self.assertTrue(result["unchanged_video"])
        self.assertEqual(result["matched_chapters"], 1)
        with self.assertRaisesRegex(ValueError, "Chapter"):
            video.verify(out, 8, 24, [192, 108], copy_of=chaptered)

    def check_delivery_profile(self, out):
        # Copy the exact picture packets. Container metadata can still change playback.
        ff = video.ffmpeg()
        cases = [
            ("rotated.mp4", ["-display_rotation", "90"], [], "display transform"),
            ("squashed.mp4", [], ["-aspect", "4:3"], "square pixels"),
            ("quicktime.mp4", [], ["-f", "mov"], "MP4"),
            ("mono.mp4", [], ["-ac", "1"], "stereo"),
            ("rate.mp4", [], ["-ar", "44100"], "48 kHz"),
        ]
        for name, before, after, error in cases:
            with self.subTest(export=name):
                path = self.root / name
                self.execute(
                    ff,
                    "-nostdin",
                    "-n",
                    *before,
                    "-i",
                    out,
                    "-c:v",
                    "copy",
                    "-c:a",
                    "aac",
                    *after,
                    path,
                )
                with self.assertRaisesRegex(ValueError, error):
                    video.verify(path, 8, 24, [192, 108], "required", copy_of=out)

    def check_late_change(self, root):
        # Substitute a different valid PNG between preflight and launching FFmpeg.
        target = batch.frame_dir(root, 18) / "frame.png"
        original = target.read_bytes()
        replacement = (batch.frame_dir(root, 11) / "frame.png").read_bytes()
        self.assertNotEqual(original, replacement)
        output = self.root / "stale.mp4"
        ff = video.ffmpeg()

        def replace_plate():
            target.write_bytes(replacement)
            return ff

        try:
            with (
                patch.object(video, "ffmpeg", replace_plate),
                self.assertRaisesRegex(ValueError, "changed after preflight"),
            ):
                video.encode(root, output)
            self.assertFalse(output.exists())
            self.assertFalse(list(self.root.glob(".movie-*")))
        finally:
            target.write_bytes(original)

    def check_rig(self, source):
        # Check exact fractional timing, a heading through 180 degrees, and a discontinuous cut.
        duration = 5 * 1001 / 30000
        controls = {
            "fps": "30000/1001",
            "shots": [
                {
                    "id": "first",
                    "keyframes": [
                        [0, 0, -20, 14, 89, -20, 0, 24],
                        [duration / 2, 0.5, -20, 14, 90, -20, 0, 24],
                        [duration, 1, -20, 14, 91, -20, 0, 24],
                    ],
                },
                {
                    "id": "last",
                    "keyframes": [
                        [0, 20, 0, 12, 179, -18, 1, 26],
                        [duration, 20, 1, 12, 181, -18, 1, 26],
                    ],
                },
            ],
        }
        batch.write_json(self.root / "controls.json", controls)
        args = [
            source,
            "build_flight.py",
            "controls.json",
            "--out",
            "rig",
            "--size",
            192,
            108,
        ]
        self.assertIn("--replace-markers", self.blend(*args, fail=True))
        self.assertFalse((self.root / "rig").exists())
        args.extend(["--replace-markers", "--omit-backdrops"])
        self.blend(*args)
        clip = "rig/flight.blend"
        digest = batch.sha(self.root / clip)
        self.blend(*args, fail=True)
        self.assertEqual(batch.sha(self.root / clip), digest)
        route = self.read("rig/route.json")
        self.assertEqual(
            [
                (s["first"], s["start"], s["end"], len(s["points"]))
                for s in route["shots"]
            ],
            [(-1, 1, 5, 9), (4, 6, 10, 9)],
        )
        self.blend(
            clip, "flight_audit.py", "--range", 1, 10, "--out", "motion-rig.json"
        )
        proof = self.read("motion-rig.json")
        self.assertEqual(proof["hits"], [])
        self.assertAlmostEqual(proof["max_speed_m_s"], 1 / duration, places=3)
        self.assertAlmostEqual(proof["max_turn_deg_s"], 2 / duration, delta=0.01)
        self.blend(
            clip,
            "route_clearance.py",
            "rig/route.json",
            "--margin",
            1,
            "--out",
            "clear.json",
        )
        self.assertTrue(
            all(not row["review_frames"] for row in self.read("clear.json")["shots"])
        )
        # A discontinuity crosses the building but neither shot does.
        cuts = {
            "shots": [
                {
                    "id": "left",
                    "start": 1,
                    "first": 1,
                    "end": 1,
                    "points": [[-6, 0, 3]],
                },
                {
                    "id": "right",
                    "start": 2,
                    "first": 2,
                    "end": 2,
                    "points": [[6, 0, 3]],
                },
            ]
        }
        batch.write_json(self.root / "cuts.json", cuts)
        probe = [
            clip,
            "route_clearance.py",
            "cuts.json",
            "--handle",
            0,
            "--margin",
            0.8,
        ]
        self.blend(*probe, "--out", "cuts-report.json")
        self.assertEqual(self.read("cuts-report.json")["samples"], 2)
        # The same movement in a single take pierces the wall at x = -5.
        cuts["shots"][0].update(end=2, points=[[-6, 0, 3], [-4, 0, 3]])
        cuts["shots"].pop()
        batch.write_json(self.root / "crossing.json", cuts)
        probe[2] = "crossing.json"
        self.blend(*probe, "--out", "blocked-route.json", fail=True)
        wall = self.read("blocked-route.json")["shots"][0]
        self.assertEqual(wall["review_frames"], [1])
        self.assertAlmostEqual(wall["closest_sample_m"], 0)
        plan = self.blend(
            clip, "render_batch.py", "--batch", "rig-check", "--device", "CPU", "--plan"
        )
        settings = json.loads(
            next(line[5:] for line in plan.splitlines() if line.startswith("PLAN "))
        )["settings"]
        self.assertEqual(settings["fps"], "30000/1001")
        self.assertEqual([m[0] for m in settings["cameras"]], [1, 6])

    def exercise(self):
        ring = [[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]]
        hole = [[-2, -2], [-2, 2], [2, 2], [2, -2], [-2, -2]]
        feature = {
            "type": "Feature",
            "id": "court",
            "properties": {"building": "school", "ground_m": 0, "height": 6},
            "geometry": {"type": "Polygon", "coordinates": [ring, hole]},
        }
        batch.write_json(
            self.root / "blocks.geojson",
            {"type": "FeatureCollection", "features": [feature]},
        )
        self.execute(
            sys.executable, S / "context_audit.py", "blocks.geojson", "review.json"
        )
        self.assertEqual(self.read("review.json")["total"], 1)
        self.execute(
            sys.executable,
            S / "prepare_blocks.py",
            "blocks.geojson",
            "blocks.json",
            "--local-m",
        )
        self.blend(None, "build_blocks.py", "blocks.json", "whitebox.blend")
        scene = "test-scene.blend"
        self.blend("whitebox.blend", HERE / "animate.py", scene)
        original = batch.sha(self.root / scene)
        self.check_rig(scene)
        self.blend(scene, "scene_audit.py", "--out", "scene.json")
        self.assertEqual(self.read("scene.json")["scenes"][0]["whitebox_holes"], 1)
        self.blend(
            scene,
            "shot_budget.py",
            "blocks.json",
            "budget.json",
            "--scene",
            "Test",
            "--range",
            11,
            18,
            "--starts",
            11,
            15,
        )
        self.assertEqual(
            [s["ranked"][0]["id"] for s in self.read("budget.json")["shots"]],
            ["court"] * 2,
        )
        self.blend(
            scene,
            "motion_audit.py",
            "--out",
            "motion.json",
            "--frames",
            11,
            13,
            18,
            "--match",
            "Car",
            "--expect",
            "travel",
            "--min-travel",
            2,
        )
        self.assertEqual(self.read("motion.json")["review"], [])
        self.blend(scene, "flight_audit.py", "--range", 11, 18, "--out", "flight.json")
        flight = self.read("flight.json")
        self.assertEqual(flight["hits"], [])
        self.assertEqual(len(flight["samples"]), 14)
        self.assertEqual(flight["max_speed_m_s"], 0)  # no false speed spike at the cut
        self.blend("whitebox.blend", HERE / "animate.py", "blocked.blend")
        self.blend(
            "blocked.blend",
            "flight_audit.py",
            "--range",
            11,
            12,
            "--out",
            "blocked.json",
            fail=True,
        )
        self.assertIn(
            "Obstruction",
            {entry["object"] for entry in self.read("blocked.json")["hits"]},
        )
        self.assertIn(
            "active sequencer strips",
            self.blend(
                "blocked.blend",
                "render_batch.py",
                "--batch",
                "denied",
                "--device",
                "CPU",
                "--plan",
                fail=True,
            ),
        )
        root = self.root / "shot"

        def render(*args, fail=False):
            return self.blend(
                scene,
                "render_batch.py",
                "--batch",
                root,
                "--device",
                "CPU",
                *args,
                fail=fail,
            )

        render("--plan")
        self.assertFalse(root.exists())
        render("--frames", "11,19", fail=True)
        self.assertFalse(root.exists())
        render("--frames", "11,14,15,18")
        self.assertEqual(video.status(root)["missing"], "12-13,16-17")
        digest = batch.sha(batch.frame_dir(root, 11) / "receipt.json")
        self.assertIn("Batch mismatch", render("--missing", "--samples", 3, fail=True))
        render("--missing", "--limit", 1)
        self.assertEqual(video.status(root)["verified"], 5)
        render("--missing")
        self.assertEqual(video.status(root)["verified"], 8)
        self.assertEqual(batch.sha(batch.frame_dir(root, 11) / "receipt.json"), digest)
        self.assertEqual(batch.sha(self.root / scene), original)
        # Exercise the independent flat-sequence check with an original receipt.
        item = self.read("shot/frames/000011/receipt.json")
        batch.write_json(
            self.root / "manifest.json",
            {"version": item["version"], "sha256": {"0011.png": item["sha256"]}},
        )
        os.link(batch.frame_dir(root, 11) / "frame.png", self.root / "0011.png")
        self.execute(
            sys.executable,
            S / "frame_audit.py",
            ".",
            "--start",
            11,
            "--end",
            11,
            "--width",
            192,
            "--height",
            108,
            "--version",
            item["version"],
            "--manifest",
            "manifest.json",
        )
        out = self.root / "movie.mp4"
        with wave.open(str(self.root / "sound.wav"), "wb") as wav:
            wav.setparams((2, 2, 48000, 0, "NONE", ""))
            wav.writeframes(bytes(4 * 16000))
        result = video.encode(root, out, audio=self.root / "sound.wav")
        self.assertGreaterEqual(result["keyframes"], 2)
        self.assertEqual(result["audio"]["hz"], 48000)
        self.check_sound_edit(out)
        self.check_delivery_profile(out)
        self.check_late_change(root)
        with self.assertRaises(ValueError):
            video.encode(root, out)
        with self.assertRaises(ValueError):
            video.verify(out, 9, Fraction(24), [192, 108])
        self.assertEqual(batch.sha(out), result["sha256"])


if __name__ == "__main__":
    unittest.main()
