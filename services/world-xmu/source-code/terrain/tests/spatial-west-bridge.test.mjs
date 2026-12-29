import { expect, test } from "bun:test";
import { approaches, scene, crossing, layered } from "./spatial-west-bridge.mjs";
import { road } from "../../frontend-web-ux/src/pages/home/relief";
import { distanceToSegment } from "../../frontend-web-ux/src/pages/home/geography";
import streets from "../../../data/survey/spatial/streets.json";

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
