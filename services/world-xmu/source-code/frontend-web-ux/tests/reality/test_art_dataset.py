"""Audit the Arts building test evidence without launching an activity route."""

import unittest
from collections import defaultdict

from evaluate import DATA, DIMENSIONS, SERVICE, digest, read


class ArtEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        additions = read(DATA / "增补索引.json")
        cls.additions = additions
        cls.places = {
            row["编号"]: row for row in additions["地点"]
            if 411 <= int(row["编号"]) <= 430
        }
        cls.folders = {key: DATA / row["目录"] for key, row in cls.places.items()}

    def test_existing_scores_and_routes(self):
        expected = {
            "索引.json": "29f18e6a22c6c27245f62598ce7d376dfb68c06960a94f3e713799e41f70f8f4",
            "断言清单.json": "fc4532cb2b8723766e2a359ffc74bec7be4ec628cb1ac054b447a73ba2535912",
            "评分约定.json": "c1a4dcde8a12ca4beca6c2d1858ac9c14bcf992a082fc9a371f647fe6b02a1c0",
            "沙盘取景.json": "6a92ee44a4ebaa1c4a35f18eaa340dc7cc8e207ddfcb6fc4a3712e16df7204ae",
            "路线.json": "62bdc6bd77cbb036ea9565c23576c076c539eb219e81fae4dfd481e4022d2313",
        }
        for filename, checksum in expected.items():
            self.assertEqual(digest(DATA / filename), checksum, filename)
        self.assertEqual(self.additions["基准摘要"], expected["索引.json"])
        self.assertEqual(set(self.places), {str(n) for n in range(411, 431)})
        self.assertEqual(len({row["定位键"] for row in self.places.values()}), 20)

    def test_travel_list_lands_before_the_first_step(self):
        folder = self.folders["412"]
        suite = read(folder / "07-测试用例/前坪落点.json")
        record = read(folder / suite["依据"])
        self.assertEqual(suite["版本"], "SIM-20261227.9")
        self.assertEqual(record["版本"], suite["版本"])
        self.assertTrue(record["授权"])
        self.assertEqual(record["地点"], suite["地点"])
        self.assertTrue((folder / "01-真实资料" / record["资料"][1]["出处"]).is_file())
        self.assertEqual(suite["验收位"]["地面"], [449.3, 17, 406.4])
        self.assertEqual(len({c["编号"] for c in suite["判据"]}), 6)
        for check in suite["判据"]:
            self.assertEqual(check["来源"], record["资料"][0]["编号"])
            self.assertEqual(check["等级"], "D")
            self.assertIn(check["维度"], DIMENSIONS)
            self.assertTrue(check["动作与预期"])

    def test_forecourt_reference_frame(self):
        folder = self.folders["412"]
        suite = read(folder / "07-测试用例/前坪构图.json")
        record = read(folder / suite["依据"])
        self.assertEqual(suite["版本"], "SIM-20261227.10")
        self.assertEqual(record["版本"], suite["版本"])
        self.assertIn("SIM-20261227.9", suite["优先级"])
        self.assertTrue(record["授权"])
        ref = record["资料"][0]
        self.assertEqual(ref["等级"], "C")
        self.assertRegex(ref["摘要"], r"^[0-9a-f]{64}$")
        self.assertEqual(len({v["对象"] for v in ref["观察"]}), 22)
        for item in ref["观察"]:
            for pixel, size in zip(item["像素"], ref["像素"]):
                self.assertTrue(0 <= pixel < size)
        self.assertEqual(suite["估计"]["等级"], "D")
        self.assertEqual(len({row["编号"] for row in suite["判据"]}), 5)
        for row in suite["判据"]:
            self.assertEqual(row["来源"], ref["编号"])
            self.assertIn(row["维度"], DIMENSIONS)
            self.assertIn(row["等级"], {"C", "D"})

    def test_art_directory_and_release_route_start_in_the_framed_court(self):
        frame = read(self.folders["412"] / "07-测试用例/前坪构图.json")
        x, _, z = frame["估计"]["地面"]
        place = read(DATA / "074-艺术学院/地点.json")
        entrance, = place["目录入口"]
        route, = (r for r in read(DATA / "路线.json") if r["编号"] == "R10")
        leg, = route["路段"]
        self.assertEqual(leg["起点"]["编号"], place["编号"])
        self.assertEqual(leg["起点"]["定位键"], entrance["键"])
        self.assertEqual(leg["终点"]["编号"], "141")
        self.assertEqual(entrance["步行入口"], [x, z])
        self.assertEqual(leg["起点"]["入口米"], [x, z])

    def test_square_and_roof_sources_keep_uncertain_details_separate(self):
        catalog = read(SERVICE / "not-code/艺术学院/取证.json")["文献"]
        archived = {
            picture["文件名"]: picture["摘要"]
            for key in ("高墙照", "外廊照")
            for picture in catalog[key]["原片索引"]
        }
        for place, name, count in (("417", "岩面和门厅", 5), ("428", "门楼和女儿墙", 4)):
            folder = self.folders[place]
            suite = read(folder / ("07-测试用例/" + name + ".json"))
            self.assertEqual(suite["版本"], "SIM-20261227.8")
            self.assertEqual(suite["依据"], "01-真实资料/" + name + ".json")
            record = read(folder / suite["依据"])
            self.assertEqual(record["地点"], place)
            self.assertEqual(record["版本"], suite["版本"])
            sources = {source["编号"]: source for source in record["资料"]}
            self.assertEqual(len(sources), 3 if place == "417" else 1)
            for source in sources.values():
                photo = source["原片"]
                expected = archived.get(photo)
                if not expected:
                    expected = digest(SERVICE / "not-code/resources/实景照片/艺术学院" / photo)
                self.assertEqual(source["摘要"], expected)
            self.assertEqual(len({r["编号"] for r in suite["判据"]}), count)
            self.assertEqual({r["等级"] for r in suite["判据"]}, {"A", "D", "E"})
            for rule in suite["判据"]:
                self.assertIn(rule["来源"], sources)
                self.assertIn(rule["维度"], DIMENSIONS)
                self.assertTrue(rule["动作与预期"])

    def test_exterior_seams_and_small_hall_closeups(self):
        seen = set()
        for place, name in (("420", "外梯接缝"), ("425", "小厅近景")):
            folder = self.folders[place]
            suite = read(folder / ("07-测试用例/" + name + ".json"))
            source = (folder / suite["依据"]).resolve()
            self.assertTrue(source.is_relative_to(DATA.resolve()))
            record = read(source)
            refs = {r["编号"]: r for r in record["资料"]}
            self.assertTrue(record["授权"])
            self.assertEqual(suite["地点"], place)
            for check in suite["判据"]:
                self.assertTrue(check["编号"].startswith(place + "-"))
                self.assertNotIn(check["编号"], seen)
                seen.add(check["编号"])
                self.assertIn(check["来源"], refs)
                self.assertIn(check["维度"], DIMENSIONS)
                self.assertIn(check["等级"], {"A", "D"})
                self.assertTrue(check["动作与预期"])
            if place == "425":
                self.assertEqual(record["版本"], suite["版本"])
                self.assertEqual(len({r["出处"] for r in refs.values()}), 2)
                photos = [p for r in refs.values() for p in r["原片"]]
                self.assertEqual(len(photos), len({p["摘要"] for p in photos}))
                self.assertGreaterEqual(len(photos), 3)
                for photo in photos:
                    self.assertRegex(photo["摘要"], r"^[0-9a-f]{64}$")
                    self.assertGreater(photo["字节"], 0)
        self.assertEqual(len(seen), 9)

    def test_west_court_stairs_beyond_the_gate(self):
        source = self.folders["414"] / "01-真实资料/阶顶航拍.json"
        evidence = read(source)
        refs = {r["编号"]: r for r in evidence["资料"]}
        self.assertEqual(len(refs), len(evidence["资料"]))
        self.assertTrue(evidence["授权"])
        for ref in refs.values():
            self.assertTrue(ref["出处"].startswith("https://"))
            self.assertRegex(ref["摘要"], r"^[0-9a-f]{64}$")
            self.assertGreater(ref["字节"], 0)
        film = refs["招生2024"]
        self.assertTrue({6.1, 10.4, 65.12, 167.42} <= {c["秒"] for c in film["取景"]})
        self.assertTrue(all(0 <= c["秒"] < film["时长秒"] for c in film["取景"]))
        seen = set()
        for key in ("413", "414", "417", "418", "419"):
            folder = self.folders[key]
            cases = read(folder / "07-测试用例/阶顶续行.json")
            self.assertEqual(key, cases["地点"])
            self.assertEqual(cases["版本"], evidence["版本"])
            self.assertEqual((folder / cases["依据"]).resolve(), source.resolve())
            for row in cases["判据"]:
                self.assertNotIn(row["编号"], seen)
                seen.add(row["编号"])
                ref = refs[row["来源"]]
                self.assertIn(row["等级"], {ref["等级"], "D", "E"})
                self.assertTrue(row["动作与预期"])
        self.assertGreaterEqual(len(seen), 16)

    def test_overhead_and_reverse_court_sightlines(self):
        folder = self.folders["414"]
        suite = read(folder / "07-测试用例/西院俯视.json")
        evidence = read(folder / suite["依据"])
        refs = {r["编号"]: r for r in evidence["资料"]}
        cases = suite["判据"]
        self.assertEqual(len({r["编号"] for r in cases}), 16)
        self.assertEqual(set(suite["关联地点"]), {r["地点"] for r in cases})
        for case in cases:
            self.assertIn(case["地点"], self.places)
            self.assertIn(case["等级"], {refs[case["来源"]]["等级"], "D", "E"})
            self.assertTrue(case["动作与预期"])
        self.assertEqual(
            {r["等级"] for r in cases if r["来源"] == "a1-17"}, {"A", "D", "E"}
        )

    def test_concert_hall_photos_and_observations(self):
        folder = self.folders["426"]
        place = read(folder / "地点.json")
        self.assertIn("演出厅", place["别名"])
        self.assertEqual(place["别名"], self.places["426"]["别名"])
        suite = read(folder / "07-测试用例/演出厅.json")
        evidence = read(folder / suite["依据"])
        self.assertEqual(evidence["地点"], "426")
        self.assertEqual(evidence["版本"], suite["版本"])
        self.assertTrue(evidence["授权"])
        sources = {ref["编号"]: ref for ref in evidence["资料"]}
        self.assertEqual(len(sources), len(evidence["资料"]))
        for ref in sources.values():
            self.assertTrue(ref["出处"].startswith("https://"))
            self.assertEqual(ref["文献等级"], "B")
        self.assertIn("365", sources["落成"]["说明"])
        self.assertIn("365", sources["厦门日报"]["说明"])
        photos = [p for ref in sources.values() for p in ref["原片"]]
        self.assertEqual(len(photos), len({p["摘要"] for p in photos}))
        for photo in photos:
            self.assertEqual(photo["等级"], "A")
            self.assertRegex(photo["摘要"], r"^[0-9a-f]{64}$")
            self.assertGreater(photo["字节"], 0)
            self.assertGreater(min(photo["尺寸"]), 300)
        views = read(folder / suite["取景"])["取景"]
        self.assertGreaterEqual(len({v["观察位"] for v in views}), 8)
        self.assertEqual({v["参考组"] for v in views}, {p["视角组"] for p in photos})
        cases = suite["判据"]
        self.assertEqual(len({r["编号"] for r in cases}), 12)
        self.assertEqual({r["维度"] for r in cases}, set(DIMENSIONS))
        self.assertTrue(all(r["来源"] in sources for r in cases))

    def test_sources_and_dated_observations(self):
        inventory = {x["路径"]: x for x in self.additions["资料清单"]}
        documents = read(SERVICE / "not-code/艺术学院/取证.json")["文献"]
        links = defaultdict(set)
        checked = set()
        for key, folder in self.folders.items():
            for source in read(folder / "01-真实资料/资料来源.json"):
                if source["等级"] == "E":
                    self.assertTrue(source["说明"])
                    continue
                path = source["路径"]
                self.assertIn(key, inventory[path]["地点"])
                self.assertTrue(source["授权"])
                self.assertEqual(source["摘要"], inventory[path]["摘要"])
                if path not in checked:
                    file = (SERVICE / path).resolve()
                    self.assertTrue(file.is_relative_to(SERVICE))
                    self.assertEqual(digest(file), source["摘要"])
                    self.assertEqual(file.stat().st_size, source["字节"])
                    checked.add(path)
                if source["编号"] in documents:
                    name = source["编号"]
                    record = documents[name]
                    for k in ("等级", "出处", "题名"):
                        self.assertEqual(record[k], source[k])
                    if record["等级"] == "A":
                        self.assertTrue(record["原片索引"])
                    links[name].add(key)
        for name, doc in documents.items():
            self.assertCountEqual(links[name], doc["关联地点"], name)
        self.assertEqual(documents["口述"]["等级"], "D")
        self.assertNotIn("430", documents["高墙照"]["关联地点"])

    def test_scenes_and_observation_coverage(self):
        places = read(DATA / "索引.json")["地点"] + self.additions["地点"]
        names = {p["编号"]: p["目录"].split("-", 1)[1] for p in places}
        keys = set()
        files = set()
        for key, folder in self.folders.items():
            with self.subTest(place=key):
                row = self.places[key]
                self.assertEqual(row["父地点"], "074")
                info = read(folder / "地点.json")
                self.assertEqual(info["定位键"], row["定位键"])
                self.assertEqual(info["相关路线"], ["R10"])
                nearby = read(folder / "04-周边环境/相邻地点.json")["相邻地点"]
                self.assertIn("074", {n["编号"] for n in nearby})
                for neighbor in nearby:
                    self.assertEqual(names[neighbor["编号"]], neighbor["名称"])
                sources = read(folder / "01-真实资料/资料来源.json")
                grades = {s["编号"]: s["等级"] for s in sources}
                self.assertEqual(len(grades), len(sources))
                cases = read(folder / "07-测试用例/回归测试.json")
                scene = read(folder / "05-交互场景/门前识别.json")
                self.assertIn(scene["编号"], {c["动作"] for c in cases if "机位" not in c})
                self.assertGreaterEqual(len(scene["动作"]), 4)
                self.assertTrue(scene["失败表现"])
                rules = read(folder / "06-验收标准/公共判据.json")["判据"]
                self.assertEqual({r["维度"] for r in rules}, set(DIMENSIONS))
                views = folder / "02-标准视图"
                plans = read(views / "待补机位.json")["机位"]
                self.assertEqual(len({p["取景"] for p in plans}), 5)
                self.assertTrue(all(p["动作"] == scene["编号"] for p in plans))
                actual = {c["机位"]: c for c in cases if "机位" in c}
                dirs = [child for child in views.iterdir() if child.is_dir()]
                self.assertEqual(len(dirs), row["机位"])
                self.assertEqual(len(actual), len(dirs))
                for view in dirs:
                    camera = read(view / "相机参数.json")
                    pose = (*camera["位置"], *camera["目标"])
                    self.assertNotIn(pose, keys)
                    keys.add(pose)
                    case = actual[camera["机位键"]]
                    criteria = read(view / "验收标准.json")
                    self.assertCountEqual(case["断言"], [r["编号"] for r in criteria])
                    rules.extend(criteria)
                    for image in read(view / "特征描述.json")["参考图"]:
                        path = (SERVICE / image["路径"]).resolve()
                        self.assertEqual(path.parent, view)
                        self.assertEqual(digest(path), image["摘要"])
                        self.assertNotIn(image["摘要"], files)
                        files.add(image["摘要"])
                        self.assertEqual(grades[image["来源"]], image["等级"])
                self.assertEqual(len(rules), row["断言"])
                for rule in rules:
                    self.assertEqual(grades[rule["来源"]], rule["等级"])
                self.assertCountEqual(
                    [rule["编号"] for rule in rules],
                    {r for c in cases for r in c["断言"]},
                )


if __name__ == "__main__":
    unittest.main()
