import { expect, test } from "bun:test";
import { approaches, scene, crossing, layered, landing, inspect } from "./spatial-west-bridge.mjs";
import { road } from "../../frontend-web-ux/src/pages/home/relief";
import { distanceToSegment } from "../../frontend-web-ux/src/pages/home/geography";
import streets from "../../../data/survey/spatial/streets.json";
import original from "../../../data/survey/spatial/west-bridge.json";

test("原件升降方向与游戏两端对应，主跨平面交点不共用桥节点", () => {
  const refs = new Map(original.vertices.map((r) => [r.node, r.gameXZ]));
  const span = original.bridge;
  expect(span.rawNodes.map((n) => refs.get(n))).toEqual(road(span.way));
  for (const arm of approaches(scene(false))) {
    const row = original.stairs.find((s) => s.way === arm.way);
    expect(row.rawNodes.map((n) => refs.get(n))).toEqual(road(arm.way));
    expect(refs.get(row.low)).toEqual(arm.street);
    expect(refs.get(row.high)).toEqual(arm.tip);
  }
  for (const row of original.below) {
    expect(row.rawSegment.some((n) => span.rawNodes.includes(n))).toBe(false);
    const line = road(row.way);
    const p = crossing(line);
    expect(p.map((v) => +v.toFixed(4))).toEqual(row.gameXZ);
    expect(
      distanceToSegment(...p, line[row.gameSegmentIndex], line[row.gameSegmentIndex + 1]),
    ).toBeLessThan(1e-7);
  }
});

test("梯路两端分别核回街道节点和桥臂，观测机位不可当作接桥点", () => {
  const arms = approaches(scene(false));
  expect(arms.map((r) => r.side)).toEqual(["SW", "NW", "SE", "NE"]);
  for (const [i, r] of arms.entries()) {
    const node = [5336455441, 4663120218, 1941112403, 5336455442][i];
    const ref = streets.anchors.find((a) => a.node === node);
    expect(ref.roads).toContain(r.way);
    expect(Math.hypot(ref.xz[0] - r.street[0], ref.xz[1] - r.street[1])).toBeLessThan(0.08);
    expect(r.streetGapM).toBeCloseTo([5.148, 13.232, 20.147, 18.233][i], 3);
    expect(road(300926349)).toContainEqual(r.tip);
    expect(Math.hypot(r.tip[0] - r.start[0], r.tip[1] - r.start[1])).toBeCloseTo(1.5, 8);
    expect(distanceToSegment(...r.tip, r.start, r.junction)).toBeLessThan(1e-8);
    expect(r.top - r.ground).toBeCloseTo(r.separationM, 8);
  }
});

test("沿轴线复算游戏接地端，不能用地图顶点、缺失或多重入口代替", () => {
  const decks = scene(false);
  const arms = approaches(decks);
  for (const [i, a] of arms.entries()) {
    const r = landing(decks, a);
    expect(r.extensionM).toBeCloseTo([0, 6, 0, 8.5][i], 6);
    expect(r.lengthM).toBeCloseTo(1.05, 6);
    expect(r.separationM).toBeCloseTo(0.035, 6);
    expect(r.streetGapM).toBeCloseTo([5.148, 9.477, 20.147, 12.481][i], 3);
    expect(distanceToSegment(...r.xz, r.start, a.junction)).toBeLessThan(1e-8);
    expect(decks.sample(...r.xz, undefined, 300926349).span.entry).toBe(true);
    expect(decks.sample(...r.start, undefined, 300926349)).toBeUndefined();
  }
  expect(() => landing({ sample: () => undefined }, arms[0])).toThrow("one landing");
  expect(() => landing({ sample: () => ({ span: { entry: true } }) }, arms[0])).toThrow(
    "one landing",
  );
});

test("单桥与装入街区后都从接地端外出发，八向正反通行无额外换层", () => {
  for (const high of [false, true]) {
    const single = inspect(high);
    const district = inspect(high, true);
    expect(district.arms).toEqual(single.arms);
    for (const r of [single, district]) {
      expect(r.levels.flatMap((l) => l.restored.map((s) => s.ok))).toEqual([
        true,
        true,
        true,
        true,
      ]);
      expect(new Set(r.walks.map((w) => w.from + w.to)).size).toBe(8);
      for (const w of r.walks) {
        expect(w.reason, w.from + " → " + w.to).toBeNull();
        expect(w.maxDeltaM).toBeLessThan(0.18);
        expect(w.transitions.map((t) => t.on)).toEqual([true, false]);
        for (const [k, side] of [w.from, w.to].entries()) {
          const [x, z] = r.arms.find((a) => a.side === side).landing.xz;
          const [u, v] = w.transitions[k].xz;
          expect(Math.hypot(x - u, z - v)).toBeLessThan(0.15);
        }
      }
    }
  }
}, 20000);

test("同一平面交点分别恢复桥上和桥下，缺失或重复交点不参与统计", () => {
  const decks = scene(false);
  for (const way of [551716657, 436816941]) {
    const r = layered(decks, way);
    expect(r.separationM).toBeGreaterThan(0);
    expect(r.restored.map((h) => h.ok)).toEqual([true, true]);
    expect(r.restored[0].y).toBeCloseTo(r.ground, 6);
    expect(r.restored[1].y).toBeCloseTo(r.top, 6);
    const p = road(way);
    expect(Math.min(...p.slice(1).map((b, i) => distanceToSegment(...r.xz, p[i], b)))).toBeLessThan(
      1e-6,
    );
    expect(crossing(p.toReversed())[0]).toBeCloseTo(r.xz[0], 7);
    expect(() => crossing([...p, ...p.toReversed()])).toThrow();
  }
  expect(() =>
    crossing([
      [0, 0],
      [1, 1],
    ]),
  ).toThrow();
});
