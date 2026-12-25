"""Offline checks use no network, player data, or browser profile."""

import json
import tempfile
import unittest
from pathlib import Path

from contours import compare, reference_files
from evaluate import DATA, LEVELS, dataset, digest, levels_reached, read, summarize
from PIL import Image, ImageDraw
from projection import distance_to_area
from report import ledger, refresh_index


def case(place, status, group="结构", evidence="A"):
    return {"地点": place, "状态": status, "维度": group, "等级": evidence}


class ScoringTests(unittest.TestCase):
    def test_equal_places_then_equal_dimensions(self):
        observations = [
            case("01", "通过"),
            case("01", "失败"),
            case("02", "通过"),
            case("02", "失败", "交互", "B"),
            case("03", "不适用"),
            case("03", "通过", evidence="C"),
            case("01", "未验证", evidence="E"),
        ]
        result = summarize(observations, "SAB")
        self.assertEqual(result["精确值"], "75/2")
        self.assertEqual(result["分母"], {"结构": 2, "交互": 1})
        self.assertEqual(result["已测"], 4)
        self.assertEqual(summarize(observations, "C")["得分"], 100)

    def test_missing_evidence_blocks_promotion(self):
        incomplete = summarize([case("01", "通过"), case("02", "未验证")], "SAB")
        self.assertIsNone(incomplete["得分"])
        self.assertEqual(levels_reached(incomplete), [])
        self.assertEqual(levels_reached({"精确值": "100"}, incomplete), [])
        self.assertIsNone(summarize([case("01", "通过", evidence="D")], "SAB")["得分"])
        with self.assertRaises(ValueError):
            summarize([case("03", "已评")], "SAB")

    def test_ladder_uses_exact_values_and_can_cross_multiple_levels(self):
        self.assertEqual(len(LEVELS), 24)
        self.assertEqual(levels_reached({"精确值": "100"}), list(LEVELS))
        self.assertEqual(
            levels_reached({"精确值": "931/10"}, {"精确值": "918/10"}), [920, 930]
        )
        self.assertEqual(
            levels_reached({"精确值": "99899999/1000000"}, {"精确值": "99"}),
            list(range(991, 999)),
        )
        self.assertEqual(
            levels_reached({"精确值": "999/10"}, {"精确值": "499/5"}), [999]
        )
        self.assertEqual(levels_reached({"精确值": "80"}, {"精确值": "90"}), [])

    def test_map_selector_and_nearest_segment(self):
        ring = [(0, 0), (6, 0), (6, 0), (6, 5), (0, 5), (0, 0)]
        self.assertEqual(distance_to_area((1, 1), ring), 0)
        self.assertEqual(distance_to_area((6, 4), ring), 0)
        self.assertEqual(distance_to_area((9, 9), ring), 5)

    def test_incomplete_release_history_cannot_be_published(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            self.assertFalse(ledger(root))
            (root / "old.html").write_text("changed")
            with self.assertRaises(ValueError):
                refresh_index(root, [{"文件": "old.html", "摘要": "0" * 64}])
            self.assertFalse((root / "index.html").exists())

    def test_blank_or_displaced_image_does_not_match(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            white = Image.new("L", (128, 96), "white")
            white.save(base / "blank.png")
            first, other = base / "first.png", base / "other.png"
            for path, x in ((first, 15), (other, 81)):
                img = white.copy()
                ImageDraw.Draw(img).rectangle([x, 20, x + 14, 72], fill=0)
                img.save(path)
            self.assertEqual(compare(first, first)["f1"], 1)
            self.assertEqual(compare(first, other)["f1"], 0)
            self.assertEqual(compare(base / "blank.png", base / "blank.png")["f1"], 0)


class InspectionIndexTests(unittest.TestCase):
    def test_offline_supplements_are_separate_from_release_gates(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            photo = root / "建南与自钦-81d6335e.html"
            photo.write_text("同机位对照", encoding="utf-8")
            entry = {
                "文件": photo.name,
                "标题": "门厅 & 楼座",
                "范围": "本地专项",
                "摘要": digest(photo),
                "说明": "不改动分数",
            }
            listing = root / "专项报告.json"
            listing.write_text(json.dumps([entry]), encoding="utf-8")
            refresh_index(root, [])
            page = (root / "index.html").read_text(encoding="utf-8")
            self.assertIn('href="' + photo.name + '"', page)
            self.assertIn("门厅 &amp; 楼座", page)
            self.assertEqual(ledger(root), [])
            for name in [
                "../" + photo.name,
                "file:///" + photo.name,
                "bad%2f-12345678.html",
            ]:
                listing.write_text(
                    json.dumps([{**entry, "文件": name}]), encoding="utf-8"
                )
                with self.assertRaises(ValueError):
                    refresh_index(root, [])
            listing.write_text(json.dumps([entry]), encoding="utf-8")
            photo.write_text("更换图片", encoding="utf-8")
            with self.assertRaises(ValueError):
                refresh_index(root, [])
            self.assertEqual((root / "index.html").read_text(encoding="utf-8"), page)


class EvidenceTests(unittest.TestCase):
    def test_registered_views_and_references(self):
        _, contract, sites, photos, models, rows, anchors, _ = dataset()
        self.assertEqual({s["分区"] for s in sites.values()}, set(contract["分区"]))
        self.assertGreaterEqual(len(sites), 349)
        self.assertGreaterEqual(len(photos), 237)
        self.assertGreaterEqual(len(models), 1229)
        self.assertGreaterEqual(len(anchors), len(sites))
        self.assertEqual(len({(x["地点"], x["编号"]) for x in rows}), len(rows))
        plan = read(DATA / "沙盘取景.json")
        self.assertEqual({row["code"] for row in plan}, set(models))
        self.assertEqual(set(reference_files(DATA, plan)), set(models))


if __name__ == "__main__":
    unittest.main()
