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
import { allowed, initial, move } from "../src/navigation";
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
  test("all 57 ground choices are legal, let visitors step away and retain the ten stamp route", () => {
    expect(places.length).toBe(10);
    let total = 0;
    for (const l of catalog) {
      const poses = new Set<string>();
      l.viewpoints.forEach((_, i) => {
        const target = landing(l, i);
        expect(allowed(target.x, target.z)).toBe(true);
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
    expect(total).toBe(57);
  });
  test("search works for aliases, areas, categories and IDs without leaking an invalid location", () => {
    expect(search(catalog, "钟楼", "", "")[0]?.place.id).toBe("clock");
    expect(search(catalog, "  钟楼  ", "教学区", "教学")[0]?.place.id).toBe("clock");
    expect(search(catalog, "湖畔 太白桥", "", "").map((l) => l.place.id)).toEqual(["lake"]);
    expect(search(catalog, "书香路", "", "校门").map((l) => l.place.id)).toEqual(["gate"]);
    expect(search(catalog, "470178162", "", "")[0]?.place.id).toBe("library");
    for (const [term, id] of [
      ["黄兴图书馆", "library"],
      ["明德讲堂", "library"],
      ["黄兴图书馆 学术报告厅", "library"],
      ["明德书吧", "library"],
      ["期刊", "library"],
      ["生日面", "dining"],
      ["黄兴图书馆 明德讲堂", "library"],
      ["一楼会议室", "sizhen"],
      ["校训 木刻", "sizhen"],
      ["坚苦真诚", "sizhen"],
      ["科学馆", "dacai"],
      ["中加国际课程中心", "chengde"],
      ["学生公寓", "dorm"],
    ] as const)
      expect(search(catalog, term, "", "").map((l) => l.place.id)).toEqual([id]);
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
