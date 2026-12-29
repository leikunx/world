import { test, expect } from "bun:test";
import { bendExtent, grid, lines, summarize } from "./spatial-track-bend.mjs";
import { inTrack } from "./spatial-approach-probe.mjs";
import { sportsPoint } from "../../frontend-web-ux/src/pages/home/sports-coordinates";

test("用双侧点辨认斜边和弯折，矩形外延面积不代表超差面积", () => {
  const b = bendExtent();
  expect(b.breaks).toHaveLength(3);
  expect(b.sectionM2).toBeCloseTo(34.2, 9);
  expect(b.outsideM2).toBeCloseTo(30.2684365, 6);
  for (let i = 1; i < b.breaks.length; i++) {
    const [x, z] = b.breaks[i - 1],
      [u, v] = b.breaks[i];
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const a = x + t * (u - x),
        c = z + t * (v - z);
      expect(inTrack(sportsPoint(a, c - 0.001))).toBe(true);
      expect(inTrack(sportsPoint(a, c + 0.001))).toBe(false);
    }
  }
});

test("固定断面格点保留轮廓内、外和矩形端外的对照，间隔不充当面积权重", () => {
  const pts = grid();
  expect(new Set(pts.map((p) => p.u + "," + p.v)).size).toBe(43 * 21);
  for (const [name, n] of [
    ["track", 86],
    ["outside", 774],
    ["control", 43],
  ])
    expect(pts.filter((p) => p.band === name)).toHaveLength(n);
  const b = bendExtent();
  expect(
    pts.every(
      (p) =>
        p.u > b.west && p.u < b.east && p.v > b.start && (p.band === "control") === p.v > b.end,
    ),
  ).toBe(true);
});

test("固定间隔可能漏掉部分标线，逐条检查线心、两侧和线尾以外", () => {
  const centres = lines().filter((p) => p.band === "paint");
  const controls = grid().filter((p) => p.band === "control");
  expect(centres).toHaveLength(6);
  expect(lines()).toHaveLength(24);
  expect(centres.filter((c) => controls.some((p) => Math.abs(p.u - c.u) <= 0.06))).toHaveLength(3);
  for (const c of centres) {
    expect(
      lines().filter(
        (p) => p.band === "beside" && Math.abs(p.u - c.u) < 0.1 && Math.abs(p.u - c.u) > 0.06,
      ),
    ).toHaveLength(2);
    expect(lines().some((p) => p.band === "past" && p.u === c.u && p.v > 309.4)).toBe(true);
  }
});
test("有符号超差分开统计，任意一组缺值均不能通过", () => {
  const one = (band, foot) => ({ band, foot, face: 0, ground: 0 });
  const a = [
    one("track", 0.0399999),
    one("outside", 0.04),
    one("outside", -0.12),
    one("control", -0.04),
    one("paint", 0),
    one("beside", 0),
    one("past", 0),
  ];
  const r = summarize(a);
  expect(r.track).toMatchObject({ above: 0, below: 0 });
  expect(r.outside).toMatchObject({ above: 1, below: 1, worst: a[2] });
  expect(r.control).toMatchObject({ above: 0, below: 1 });
  expect(() => summarize(a.slice(1))).toThrow();
  expect(() => summarize([...a, one("new", 0)])).toThrow();
  expect(() => summarize([...a, one("outside", null)])).toThrow();
  expect(() => summarize([...a, { ...a[0], face: NaN }])).toThrow();
});
