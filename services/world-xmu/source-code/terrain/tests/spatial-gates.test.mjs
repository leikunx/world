import { test, expect } from "bun:test";
import { gateCheck, local } from "./spatial-gates.mjs";
import { gatePoint, gates, qunxianSideAxis } from "../../frontend-web-ux/src/pages/home/gates";
import {
  masterHall,
  westMaster,
  northMaster,
} from "../../frontend-web-ux/src/pages/home/east-plan";
import { directoryPlaces, walkStart } from "../../frontend-web-ux/src/pages/home/campus-index";
import streets from "../../../data/survey/spatial/streets.json";

test("分辨旧表门线、装配门中、地点标签与室外步行点", () => {
  const rows = gateCheck();
  const expected = [
    ["136", 0, qunxianSideAxis, -11],
    ["143", 240.4163, 0, 4],
    ["347", 256.2819, 0, 2.5],
    ["348", 312.9115, -4.2, 4],
  ];
  expect(rows).toHaveLength(4);
  for (const [i, r] of rows.entries()) {
    const [site, shift, u, v] = expected[i];
    expect(r.site).toBe(site);
    expect(r.shiftM).toBeCloseTo(shift, 4);
    expect(r.labelXZ).toEqual(r.current);
    expect(r.localUV[0]).toBeCloseTo(u, 8);
    expect(r.localUV[1]).toBeCloseTo(v, 8);
    expect(r.guided).toEqual(r.start);
    expect(r.direct).toEqual(r.start);
    const g = gates.find((g) => g.id === r.id);
    const p = gatePoint(g, u, v);
    expect(r.start[0]).toBeCloseTo(p.x, 8);
    expect(r.start[1]).toBeCloseTo(p.z, 8);
    if (i > 0) {
      const master = [masterHall, westMaster, northMaster][i - 1];
      expect(r.archivedXZ).toEqual([master.x, master.z]);
      expect(r.archivedYaw).toBe(master.yaw);
    }
    if (i < 3) expect(streets.gameGates.find((g) => g.id === r.id).xz).toEqual(r.current);
  }
  expect(rows[0].snapshotShiftM).toBeCloseTo(5.15967, 5);
  expect(rows[1].snapshotShiftM).toBeLessThan(1e-6);
  expect(rows[1].archivedSpan).toBe(46);
  expect(rows[1].width).toBe(19);
  for (const r of rows.slice(2)) {
    expect(r.snapshot).toBeNull();
    expect(r.snapshotShiftM).toBeNull();
  }
});

test("同落点的生活区目录与大门共享门外坐标，不把公交设施或西门并入", () => {
  const rows = gateCheck();
  const s = walkStart(directoryPlaces.find((p) => p.key === "stop-17"));
  expect([s.x, s.z]).toEqual(rows[1].start);
  const [x, z] = streets.gameStops.find((p) => p.id === "flats").centreXZ;
  expect(Math.hypot(s.x - x, s.z - z)).toBeCloseTo(197.88, 2);
  expect(rows[2].start).not.toEqual(rows[1].start);
});

test("门轴反算保留内外方向，拒绝缺失方向与空坐标", () => {
  const g = { x: 0, z: 0, yaw: Math.PI / 2 };
  expect(local(g, [2, 3])[0]).toBeCloseTo(-3);
  expect(local(g, [2, 3])[1]).toBeCloseTo(2);
  for (const p of [[null, 1], [2], [], [NaN, 2]]) expect(() => local(g, p)).toThrow();
  expect(() => local({ ...g, yaw: null }, [2, 3])).toThrow();
});
