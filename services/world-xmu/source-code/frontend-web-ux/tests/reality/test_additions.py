"""Verify the Siming additions using only the checked-in dataset and evidence."""

import unittest
from collections import defaultdict
from math import atan2, degrees, dist

from evaluate import DATA, DIMENSIONS, SERVICE, digest, read


ADDITION_VERSION = "SIM-20261226.1"
OFFICIAL_DOCS = "not-code/思明生活服务与园区入口/校方资料.json"
# Preserve both the frozen scoring inputs and the existing activity routes.
FROZEN = {
    "索引.json": "29f18e6a22c6c27245f62598ce7d376dfb68c06960a94f3e713799e41f70f8f4",
    "断言清单.json": "fc4532cb2b8723766e2a359ffc74bec7be4ec628cb1ac054b447a73ba2535912",
    "评分约定.json": "c1a4dcde8a12ca4beca6c2d1858ac9c14bcf992a082fc9a371f647fe6b02a1c0",
    "沙盘取景.json": "6a92ee44a4ebaa1c4a35f18eaa340dc7cc8e207ddfcb6fc4a3712e16df7204ae",
    "路线.json": "62bdc6bd77cbb036ea9565c23576c076c539eb219e81fae4dfd481e4022d2313",
}


class AdditionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = read(DATA / "索引.json")
        cls.additions = read(DATA / "增补索引.json")
        cls.places = {row["编号"]: row for row in cls.additions["地点"]}
        cls.all_places = {row["编号"]: row for row in cls.base["地点"]} | cls.places
        cls.folders = {key: DATA / row["目录"] for key, row in cls.places.items()}
        cls.info = {key: read(folder / "地点.json") for key, folder in cls.folders.items()}

    def indexed(self, rows, field="编号"):
        indexed = {row[field]: row for row in rows}
        self.assertEqual(len(indexed), len(rows), f"Repeated {field}")
        return indexed

    def test_frozen_scoring_inputs(self):
        for filename, expected in FROZEN.items():
            with self.subTest(file=filename):
                self.assertEqual(digest(DATA / filename), expected)
        self.assertEqual(self.base["版本"], "SIM-20261224.1")
        self.assertEqual(self.additions["基准版本"], self.base["版本"])
        self.assertEqual(self.additions["基准摘要"], FROZEN["索引.json"])
        self.assertEqual(len(self.base["地点"]), 349)

    def test_place_ids_and_relationships(self):
        self.assertEqual(self.additions["服务"], self.base["服务"])
        self.assertEqual(self.indexed(self.additions["地点"]), self.places)
        self.assertEqual(len(self.all_places), len(self.places) + len(self.base["地点"]))
        self.indexed(self.additions["地点"], "定位键")
        self.assertRegex(self.additions["版本"], r"^SIM-[0-9]{8}\.[0-9]+$")
        self.assertNotEqual(self.additions["版本"], self.base["版本"])
        batch_ids = {str(number) for number in range(350, 411)}
        self.assertLessEqual(batch_ids, self.places.keys())
        if self.additions["版本"] == ADDITION_VERSION:
            self.assertEqual(self.places.keys(), batch_ids)

        for key, row in self.places.items():
            with self.subTest(place=key):
                info = self.info[key]
                self.assertRegex(key, r"^[0-9]{3,}$")
                self.assertEqual(row["目录"], f"{key}-{info['名称']}")
                for field in ("编号", "父地点", "分区", "类型", "定位键", "别名", "状态", "优先级"):
                    self.assertEqual(info[field], row[field], field)

                relations = read(self.folders[key] / "04-周边环境/相邻地点.json")
                neighbors = self.indexed(relations["相邻地点"])
                self.assertNotIn(key, neighbors)
                for neighbor, record in neighbors.items():
                    self.assertIn(neighbor, self.all_places)
                    name = self.all_places[neighbor]["目录"].split("-", 1)[1]
                    self.assertEqual(record["名称"], name)

                parent = info["父地点"]
                if parent is not None:
                    self.assertIn(parent, neighbors)
                seen = {key}
                while parent is not None:
                    self.assertNotIn(parent, seen, "Parent cycle")
                    self.assertIn(parent, self.all_places)
                    seen.add(parent)
                    parent = self.all_places[parent]["父地点"]

        for pending in self.additions["待定位"]:
            with self.subTest(pending=pending["名称"]):
                self.assertLessEqual(set(pending.get("关联地点", [])), self.all_places.keys())

    def test_service_and_gate_identities(self):
        original_keys = {row.get("定位键") for row in self.base["地点"]}
        for key, place in self.info.items():
            with self.subTest(place=key):
                self.assertTrue(place["定位键"].strip())
                self.assertNotIn(place["定位键"], original_keys)
        if self.additions["版本"] != ADDITION_VERSION:
            return
        # Pin the reviewed identities for this edition only. Later batches can
        # add places or revise a residential use when new evidence is available.
        groups = {
            "银行": range(350, 353),
            "超市": (353, 354, 355, 389),
            "咖啡厅": (*range(364, 370), *range(390, 395)),
            "学生宿舍园区入口": range(370, 376),
            "住宅园区入口": range(376, 386),
            "教工住宅车道入口": (386,),
        }
        for name, numbers in groups.items():
            with self.subTest(category=name):
                actual = {key for key, place in self.info.items() if place["类型"] == name}
                self.assertEqual(actual, {str(n) for n in numbers})
        gates = {key for key, place in self.info.items() if place.get("门线编号")}
        self.assertEqual(gates, {str(n) for n in range(370, 387)})

    def test_evidence_and_local_scenario_links(self):
        routes = self.indexed(read(DATA / "路线.json"))
        for key, folder in self.folders.items():
            with self.subTest(place=key):
                info = self.info[key]
                sources = self.indexed(read(folder / "01-真实资料/资料来源.json"))
                structure = read(folder / "03-建筑结构/识别与开口.json")
                self.assertTrue(structure)
                environment = read(folder / "04-周边环境/相邻地点.json")
                for record in [*structure, environment]:
                    self.assertEqual(record["等级"], sources[record["来源"]]["等级"])
                neighbors = self.indexed(environment["相邻地点"])
                for route_id in info["相关路线"]:
                    route = routes[route_id]
                    self.assertTrue(neighbors.keys() & set(route["地点"]), route_id)
                    self.assertLessEqual(info["优先级"], route["等级"], route_id)
                scene = read(folder / "05-交互场景/门前识别.json")
                for field in ("角色", "起点", "终点", "前置", "动作", "失败表现"):
                    self.assertTrue(scene[field], field)
                cases = read(folder / "07-测试用例/回归测试.json")
                self.assertIn(scene["编号"], {case["动作"] for case in cases if "机位" not in case})

    def test_source_digests_and_backlinks(self):
        sources = self.indexed(self.additions["资料清单"], "路径")
        base_sources = {row["路径"]: row["摘要"] for row in self.base["资料清单"]}
        for filename, entry in sources.items():
            with self.subTest(source=filename):
                path = (SERVICE / filename).resolve()
                self.assertTrue(path.is_relative_to(SERVICE))
                self.assertEqual(path.relative_to(SERVICE).as_posix(), filename)
                self.assertEqual(path.stat().st_size, entry["字节"])
                self.assertEqual(digest(path), entry["摘要"])
                if filename in base_sources:
                    self.assertEqual(entry["摘要"], base_sources[filename])

        backlinks = defaultdict(set)
        documents = read(SERVICE / OFFICIAL_DOCS)["文献"]
        document_backlinks = defaultdict(set)
        for key, folder in self.folders.items():
            with self.subTest(place=key):
                for source in self.indexed(read(folder / "01-真实资料/资料来源.json")).values():
                    if source["等级"] == "E" and not source.get("路径"):
                        continue
                    filename = source["路径"]
                    for field in ("摘要", "字节"):
                        self.assertEqual(source[field], sources[filename][field], filename)
                    backlinks[filename].add(key)
                    if filename == OFFICIAL_DOCS:
                        ref = source["定位"].removeprefix("文献.")
                        self.assertEqual(source["出处"], documents[ref]["出处"])
                        document_backlinks[ref].add(key)
        self.assertEqual(backlinks.keys(), sources.keys())
        for filename, entry in sources.items():
            self.assertCountEqual(entry["地点"], backlinks[filename], filename)
        for ref, document in documents.items():
            added = [key for key in document["关联地点"] if key in self.places]
            self.assertLessEqual(set(document["关联地点"]), self.all_places.keys(), ref)
            self.assertCountEqual(added, document_backlinks[ref], ref)

    def test_model_views_and_assertion_references(self):
        view_keys = {row["键"] for row in read(DATA / "断言清单.json")}
        for key, folder in self.folders.items():
            with self.subTest(place=key):
                sources = self.indexed(read(folder / "01-真实资料/资料来源.json"))
                rules = read(folder / "06-验收标准/公共判据.json")["判据"]
                common = {rule["编号"] for rule in rules}
                view_rules = {}
                poses = set()
                views = sorted((folder / "02-标准视图").glob("*/"))
                for view in views:
                    camera = read(view / "相机参数.json")
                    view_key = camera["机位键"]
                    self.assertTrue(view_key.strip())
                    self.assertNotIn(view_key, view_keys)
                    view_keys.add(view_key)
                    pose = (tuple(camera["位置"]), tuple(camera["目标"]))
                    self.assertNotIn(pose, poses, view_key)
                    poses.add(pose)

                    references = read(view / "特征描述.json")["参考图"]
                    self.assertTrue(references, view_key)
                    for ref in references:
                        path = (SERVICE / ref["路径"]).resolve()
                        self.assertEqual(path.parent, view.resolve())
                        self.assertEqual(digest(path), ref["摘要"], view_key)
                        self.assertEqual(ref["等级"], "C")
                        self.assertEqual(sources[ref["来源"]]["等级"], "C")
                    at_view = read(view / "验收标准.json")
                    view_rules[view_key] = {rule["编号"] for rule in at_view}
                    self.assertTrue(view_rules[view_key], view_key)
                    rules += at_view

                self.assertEqual(len(view_rules), self.places[key]["机位"])
                assertions = self.indexed(rules)
                self.assertEqual(len(assertions), self.places[key]["断言"])
                for rule in assertions.values():
                    self.assertIn(rule["维度"], DIMENSIONS)
                    self.assertIn(rule["等级"], {"S", "A", "B", "C", "D", "E"})
                    self.assertEqual(rule["等级"], sources[rule["来源"]]["等级"], rule["编号"])

                cases = self.indexed(read(folder / "07-测试用例/回归测试.json"))
                referenced = set()
                checked_views = defaultdict(set)
                for case in cases.values():
                    refs = set(case["断言"])
                    self.assertTrue(refs, case["编号"])
                    self.assertEqual(len(refs), len(case["断言"]), case["编号"])
                    referenced.update(refs)
                    if "机位" in case:
                        view_key = case["机位"]
                        self.assertIn(view_key, view_rules)
                        self.assertLessEqual(refs, common | view_rules[view_key])
                        checked_views[view_key].update(refs & view_rules[view_key])
                self.assertEqual(referenced, assertions.keys())
                self.assertEqual(dict(checked_views), view_rules)

    def test_map_markers_and_game_entrances(self):
        survey = SERVICE / "data/survey/xmu-map"
        records = read(survey / "source-inventory.json")["records"]
        markers = self.indexed(read(survey / "places.json"), "key")
        for key, info in self.info.items():
            if "校图记录" not in info:
                continue
            with self.subTest(place=key):
                record = info["校图记录"]
                marker_key = record["键"]
                self.assertEqual(info["定位键"], marker_key)
                self.assertEqual(record["校区编号"], 377507)
                self.assertEqual(record["目录原名"], records[marker_key][0])
                marker = markers[marker_key]
                pin = record["图签坐标XZ米"]
                self.assertEqual(pin, [marker["x"], marker["z"]])
                self.assertEqual(record["静态目录步行点XZ米"], marker["walk"])

                group = self.all_places[info["原图签归组"]]
                entries = self.indexed(read(DATA / group["目录"] / "地点.json")["目录入口"], "键")
                entry = entries[marker_key]
                self.assertEqual(info["位置"], entry["图签位置"])
                self.assertEqual(info["位置等级"], "D")
                game_walk = record.get("现有游戏步行点XZ米")
                self.assertEqual(game_walk, entry["步行入口"])
                if game_walk is not None:
                    center = record.get("校图配准中心XZ米", pin)
                    self.assertAlmostEqual(
                        record["游戏步行点距校图点约米"], dist(game_walk, center), places=2
                    )

    def test_gate_lines_and_merged_leaves(self):
        boundaries = self.indexed(read(DATA / "住宅与边界.json")["楼体与线段"], "id")
        origin = read(DATA / "坐标系统.json")["原点"]
        owners = {}
        for key, info in self.info.items():
            if not info["定位键"].startswith("门线-"):
                continue
            with self.subTest(place=key):
                codes = info["门线编号"]
                self.assertEqual(info["定位键"], "门线-" + "-".join(codes))
                self.assertIn(len(codes), (1, 2))
                line = info["门线"]
                endpoints = line["端点平面米"]
                if len(codes) == 2:
                    source_lines = line["门扇线平面米"]
                    self.assertEqual(source_lines.keys(), set(codes))
                    self.assertEqual(endpoints, [source_lines[code][0] for code in codes])
                else:
                    source_lines = {codes[0]: endpoints}
                for code in codes:
                    self.assertNotIn(code, owners)
                    owners[code] = key
                    geometry = boundaries[code]["geometry"]
                    self.assertEqual(geometry["type"], "LineString")
                    pairs = zip(geometry["coordinates"], source_lines[code], strict=True)
                    for (longitude, latitude), point in pairs:
                        projected = (
                            (longitude - origin["经度"]) * 101390,
                            (origin["纬度"] - latitude) * 110760,
                        )
                        # GeoJSON stores seven decimal places in degrees.
                        self.assertLess(dist(point, projected), 0.01, code)

                a, b = endpoints
                midpoint = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
                self.assertAlmostEqual(dist(a, b), line["门线长度米"], places=3)
                self.assertLess(dist(midpoint, line["中点平面米"]), 0.001)
                x, _, z = info["位置"]
                self.assertLess(dist(midpoint, (x, z)), 0.001)
                self.assertEqual(info["位置等级"], "D")
                self.assertEqual(info["朝向"], line["面对门方位角度"])
                bearing = degrees(atan2(b[0] - a[0], a[1] - b[1])) % 360
                self.assertAlmostEqual(bearing, line["门线方位角度"], places=3)
                if self.additions["版本"] == ADDITION_VERSION:
                    self.assertIsNone(info["住宿性别"])
                    self.assertIsNone(info["营业或开放状态"])

        for key, codes in {"381": ("C76", "C77"), "382": ("C128", "C129")}.items():
            self.assertEqual([owners[code] for code in codes], [key, key])


if __name__ == "__main__":
    unittest.main()
