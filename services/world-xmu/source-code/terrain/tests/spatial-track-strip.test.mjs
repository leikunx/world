import { test, expect } from "bun:test";
import { cuts, stripBounds, counts } from "./spatial-track-strip.mjs";
import { inTrack } from "./spatial-approach-probe.mjs";
import { sportsPoint } from "../../frontend-web-ux/src/pages/home/sports-coordinates";

test("沿斜边取切点，正反环序、顶点和多段分开核对", () => {
  const pts = [
    [0, 0],
    [4, 0],
    [4, 4],
    [3, 4],
    [3, 1],
    [1, 1],
    [1, 4],
    [0, 4],
  ];
  for (const ring of [pts, pts.toReversed()]) {
    expect(cuts(ring, 1, 2)).toEqual([0, 1, 3, 4]);
    expect(cuts(ring, 0, 2)).toEqual([0, 1]);
    expect(cuts(ring, 1, -1)).toEqual([]);
  }
  expect(
    cuts(
      [
        [0, 1],
        [3, 0],
        [3, 2],
      ],
      1,
      1,
    ),
  ).toEqual([0, 3]);
  expect(() => cuts(pts, 2, 1)).toThrow();
  expect(() =>
    cuts(
      [
        [null, 1],
        [1, 2],
        [0, 1],
      ],
      1,
      1,
    ),
  ).toThrow();
});

test("蓝绿带端与跑道外圈相交，不能用矩形支撑代替描边", () => {
  const b = stripBounds();
  expect(b.join).toBeCloseTo(274.8096, 4);
  expect(b.width).toBeCloseTo(0.0563359, 6);
  expect(b.planGapM2).toBeCloseTo(0.191812, 5);
  for (const { u, v } of b.cuts) {
    expect(v).toHaveLength(2);
    for (const p of [268.2, 269, 270, 271, 272, 273.4, 305, 306])
      expect(inTrack(sportsPoint(u, p))).toBe(p > v[0] && p < v[1]);
  }
});

test("按未取整差值严格判定，两侧超差均计入并保留最长连续段", () => {
  const rows = [0.04, -0.04, 0.039999, -0.052, 0, 0.039999].map((gap) => ({ gap }));
  expect(counts(rows)).toEqual({ frames: 6, missed: 3, longest: 2, worst: rows[3] });
  expect(() => counts([])).toThrow();
  expect(() => counts([{ gap: null }])).toThrow();
});
