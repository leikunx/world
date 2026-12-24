import { describe, expect, test } from "bun:test";
import {
  angleIndex,
  buildings,
  catalog,
  gates,
  landing,
  locate,
  search,
  topics,
} from "../src/atlas/catalog";
import { readPose, serialize, viewpoint } from "../src/atlas/camera";
import { allowed, canStand, initial, move, readSave } from "../src/navigation";
import { survey, places } from "../src/site";
import { heights } from "../src/massing";

describe("Mingde two-model campus", () => {
  test("every mapped structure and both gates have a unique, source-backed selection", () => {
    const features = survey.filter((w) => w.kind === "building" || w.kind === "gate");
    expect(features).toHaveLength(14);
    expect(buildings).toHaveLength(12);
    expect(gates.map((l) => l.place.name)).toEqual(["东门", "南门"]);
    for (const way of features) {
      const match = catalog.filter((l) => l.osm === way.id);
      expect(match).toHaveLength(1);
      expect(match[0]!.outline).toEqual(way.p);
      if (way.kind === "building") expect(match[0]!.height).toBe(heights[way.id.slice(6)]);
    }
    expect(new Set(catalog.map((l) => l.place.id)).size).toBe(catalog.length);
    expect(catalog.filter((l) => l.place.sheet)).toHaveLength(4);
    for (const place of places) expect(locate(place.id)?.place).toBe(place);
    for (const topic of topics) expect(locate(topic.place)).toBeDefined();
  });
  test("all 252 ground and indoor choices are legal, let visitors step away and retain the ten stamp route", () => {
    expect(places.length).toBe(10);
    let total = 0;
    for (const l of catalog) {
      const poses = new Set<string>();
      l.viewpoints.forEach((_, i) => {
        const target = landing(l, i);
        expect(canStand(target.x, target.z, target.rise ?? 0), target.name).toBe(true);
        if (!target.rise) expect(allowed(target.x, target.z)).toBe(true);
        expect(readSave(JSON.stringify({ v: 1, layout: 6, ...initial(target) }))).toEqual(
          initial(target),
        );
        const state = initial(target);
        move(state, 0.08, 1, 0, 0, false);
        if (state.x === target.x && state.z === target.z) move(state, 0.08, -1, 0, 0, false);
        expect(Math.hypot(state.x - target.x, state.z - target.z)).toBeGreaterThan(0);
        const pose = viewpoint(l, i);
        expect(serialize(readPose(serialize(pose))!)).toBe(serialize(pose));
        poses.add(serialize(pose));
        total++;
      });
      expect(poses.size).toBe(3);
    }
    expect(total).toBe(252);
    expect(catalog.filter((l) => !l.detail)).toHaveLength(80);
    expect(catalog.filter((l) => l.detail && l.no === undefined)).toHaveLength(4);
    expect(catalog.flatMap((l) => (l.no ? [l.no] : [])).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 79 }, (_, i) => i + 1),
    );
  });
  test("numbers, full names and local aliases take visitors to the intended spot", async () => {
    const index = await Bun.file(
      new URL("../../../test/dataset/索引.json", import.meta.url),
    ).json();
    for (const p of index.地点) {
      for (const name of [p.编号, p.目录.slice(4), ...p.别名]) {
        expect(locate(name)?.place.id, name).toBe(p.定位键);
        expect(search(catalog, name, "", "")[0]?.place.id, name).toBe(p.定位键);
      }
    }
    expect(locate("北侧")).toBeUndefined();
  });
  test("search works for aliases, areas, categories and IDs without leaking an invalid location", () => {
    expect(search(catalog, "钟楼", "", "")[0]?.place.id).toBe("clock");
    expect(search(catalog, "  钟楼  ", "教学区", "教学")[0]?.place.id).toBe("clock");
    expect(search(catalog, "湖畔 太白桥", "", "").map((l) => l.place.id)).toEqual([
      "taibai",
      "lake",
      "east-bank",
    ]);
    expect(search(catalog, "期刊", "", "").map((l) => l.place.id)).toEqual([
      "hall-library",
      "library",
    ]);
    expect(search(catalog, "学生公寓", "", "").map((l) => l.place.id)).toEqual([
      "dorm",
      "dorm-north",
      "dorm-middle",
      "dorm-south",
    ]);
    expect(search(catalog, "书香路", "", "校门").map((l) => l.place.id)).toEqual(["gate"]);
    expect(search(catalog, "470178162", "", "")[0]?.place.id).toBe("library");
    for (const [term, id] of [
      ["黄兴图书馆", "library"],
      ["明德讲堂", "library"],
      ["黄兴图书馆 学术报告厅", "library"],
      ["明德书吧", "library"],
      ["院士摇篮", "academicians"],
      ["010", "chuci"],
      ["生日面", "dining"],
      ["黄兴图书馆 明德讲堂", "library"],
      ["一楼会议室", "sizhen"],

      ["科学馆", "dacai"],
      ["中加国际课程中心", "chengde"],
    ] as const)
      expect(search(catalog, term, "", "").map((l) => l.place.id)).toEqual([id]);
    expect(search(catalog, "诗墙", "", "").map((l) => l.place.id)).toEqual(["poem", "link-north"]);
    expect(search(catalog, "坚苦真诚", "", "").map((l) => l.place.id)).toEqual([
      "hall-sizhen",
      "sizhen",
      "motto-stone",
    ]);
    expect(search(catalog, "校训 木刻", "", "").map((l) => l.place.id)).toEqual([
      "sizhen",
      "hall-sizhen",
    ]);
    expect(search(catalog, "没有这个地方", "", "")).toEqual([]);
    expect(locate("__proto__")).toBeUndefined();
    expect(locate("乐诚堂")?.place).toBe(locate("470178164")?.place);
    for (const n of [null, "-1", "4", "Infinity", "x", "2.2"]) expect(angleIndex(n)).toBe(0);
    for (const bad of ["0,1", "NaN,1,2,3,4,5", "1002,0,0,0,0,0", "0,,0,0,0,0"])
      expect(readPose(bad)).toBeUndefined();
    const pose = readPose("450,200,-900,99,-9,-1")!;
    expect(pose.span).toBe(18);
    expect(pose.pitch).toBe(0.24);
    expect(Math.hypot(pose.x, pose.z)).toBeLessThan(245);
  });
});
describe("walkway names are independent from the ten stamp pins", () => {
  test("a nearby road, school link or residence takes precedence over distant landmarks", async () => {
    const { nearby, houseLink } = await import("../src/whereabouts");
    expect(nearby(101.4, -132.42)?.name).toBe("成德楼两翼连廊");
    expect(nearby(85, -142.7)?.name).toBe("成德楼北翼");
    expect(nearby(-106.6, -64.2)?.name).toBe("足球场");
    expect(nearby(69, 68)?.name).toBe("宿舍北庭");
    expect(nearby(98, 105)?.name).toBe("宿舍南庭");
    expect(nearby(69.5, 135.9)?.name).toBe("教师公寓");
    expect(houseLink(141, 69.6)?.name).toBe("北中架空通道");
    expect(houseLink(124, 105.2)?.name).toBe("中南架空通道");
    for (const p of places) expect(nearby(p.x, p.z)).toBe(p);
  });
  test("every main entry has the documented five-view orientation", async () => {
    const { fronts } = await import("../src/atlas/elevation-list");
    const index = await Bun.file(
      new URL("../../../test/dataset/索引.json", import.meta.url),
    ).json();
    const ids = [];
    for (const p of index.地点) {
      // The memorial's narrow ends have oblique studies in the archive.
      // Also check the front orientation for its additional live views.
      if (!p.五向正投影 && p.定位键 !== "academicians") continue;
      ids.push(p.定位键);
      const meta = await Bun.file(
        new URL("../../../test/dataset/" + p.目录 + "/地点.json", import.meta.url),
      ).json();
      expect((fronts.get(p.定位键)! * 180) / Math.PI, p.定位键).toBeCloseTo(meta.正向角度, 2);
    }
    expect([...fronts.keys()].sort()).toEqual(ids.sort());
  });
});
