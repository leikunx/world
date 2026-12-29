import { expect, test } from "bun:test";
import { inspectPaint, intervals } from "./spatial-paint.mjs";
import streets from "../../../data/survey/spatial/streets.json";
import {
  crossings,
  marketRoad,
  westRoad,
  streetAt,
} from "../../frontend-web-ux/src/pages/home/street-plan";

test("合并横断面的同色三角片，留住相邻白条的真实间隔", () => {
  const block = (a, b) => [
    [
      [0, a],
      [0, b],
      [2, a],
    ],
    [
      [2, a],
      [0, b],
      [2, b],
    ],
  ];
  const faces = [...block(-2, -1), ...block(-1 + 0.0001, 0), ...block(0.01, 1)];
  for (const at of [0, 0.5, 1, 2]) {
    expect(intervals(faces.toReversed(), at)).toEqual([
      [-2, 0],
      [0.01, 1],
    ]);
  }
  expect(intervals(faces, 2.1)).toEqual([]);
});

test("两档渲染的斑马线按实际网格取左右端，隔离路标、导航线和实景空值", () => {
  const low = inspectPaint(false);
  expect(inspectPaint(true)).toEqual(low);
  expect(streets.field.crossingEndpoints).toBeNull();
  for (const [i, s] of low.entries()) {
    const [axis, station, width, gaps, count] =
      i === 0
        ? [westRoad, 8.1, 0.3795, [-0.05975, -0.05975], 8]
        : [marketRoad, 24.8, 0.429, [0.5205, 0.5305], 12];
    const ref = streets.anchors.find((a) => a.node === s.node);
    expect(ref.roads).toContain(s.way);
    expect(ref.xz.map((v) => +v.toFixed(1))).toEqual(axis[0]);
    expect(s.layer).toBe(0);
    expect(s.stationM).toBeCloseTo(station, 4);
    expect(s.alongM).toBeCloseTo(3, 3);
    expect(s.lateralM).toHaveLength(count);
    for (const [l, r] of s.lateralM) expect(r - l).toBeCloseTo(width, 3);
    expect(s.samples).toBe(3 * count);
    expect(s.maxErrorM).toBeLessThan(0.0001);
    for (const [j, v] of [s.lateralM[0][0], s.lateralM.at(-1)[1]].entries()) {
      const point = streetAt(axis, station, v);
      expect(s.paintXZ[j][0]).toBeCloseTo(point.x, 4);
      expect(s.paintXZ[j][1]).toBeCloseTo(point.z, 4);
      expect(s.toPavementM[j]).toBeCloseTo(gaps[j], 3);
      expect(s.toRoadEdgeM[j]).toBeGreaterThan(0);
    }
  }
  const [west, market] = low;
  const guide = streets.gameCrossings.find((c) => c.intersections.some(([id]) => id === west.way));
  expect(west.centerXZ.map((v) => +v.toFixed(2))).toEqual(guide.intersections[0].slice(1));
  for (const [i, [x, z]] of west.paintXZ.entries()) {
    const [a, b] = guide.segment[i];
    expect(Math.hypot(x - a, z - b)).toBeGreaterThan(1.5);
  }
  for (const [i, [x, z]] of market.paintXZ.entries()) {
    const p = crossings[i];
    expect(Math.hypot(x - p.x, z - p.z)).toBeGreaterThan(2);
  }
});
