import { expect, test } from "bun:test";
import { lakeside } from "../../src/indoor/lakeside";
import { accessible } from "../../src/indoor/motion";
test("VT169: an open ribbed canopy spans the cafe and its white gallery", () => {
  const jetty = lakeside("165");
  const pieces = jetty.pieces;
  expect(
    pieces.filter((p) => p.finish === "ivory" && p.y > 6 && Math.abs(p.roll) > 0.33).length,
  ).toBeGreaterThan(60);
  expect(
    pieces.filter((p) => p.finish === "scarlet" && Math.abs(p.x) > 9 && p.y < 4).length,
  ).toBeGreaterThan(5);
  expect(
    pieces.filter(
      (p) => p.finish === "iron" && p.y > 3 && Math.abs(p.z + 5.582) < 0.19 && p.w >= 2,
    ),
  ).toHaveLength(2);
  expect(
    pieces.filter((p) => p.finish === "chrome" && p.h > 1 && p.y > 1 && Math.abs(p.x) < 0.2),
  ).toHaveLength(2);
  expect(accessible(jetty, 0, -5.55, 0.657)).toBeNull();
});
test("VT170 and VT173: both views converge on the same glass-sided landing", () => {
  for (const id of ["166", "167"]) {
    const p = lakeside(id);
    const glass = p.pieces.filter(
      (q) => q.finish === "glass" && Math.abs(Math.abs(q.x) - 1.523) < 0.01 && q.d > 5.3 && q.z > 6,
    );
    expect(glass).toHaveLength(2);
    const bridge = glass[0]!;
    expect(bridge.z).toBeGreaterThan(p.depth / 2 + 2);
    expect(bridge.y - p.stations[0]!.floor).toBeCloseTo(id === "166" ? 0.546 : -3.814, 2);
    expect(
      p.pieces.filter(
        (q) =>
          q.finish === "warm" && Math.abs(q.x) > 1.45 && Math.abs(q.x) < 1.49 && q.z > p.depth / 2,
      ),
    ).toHaveLength(6);
    expect(accessible(p, 0, bridge.z, p.stations[0]!.floor)).toBeNull();
  }
  const upper = lakeside("167");
  expect(upper.pieces.find((p) => p.finish === "laneWater")!.y).toBeLessThan(-4);
  expect(
    upper.pieces.filter((p) => p.finish === "iron" && Math.abs(p.roll) > 0.32 && Math.abs(p.x) > 5)
      .length,
  ).toBeGreaterThan(4);
});

test("VT173: the exposed keys, bridge end and two vaults register in one view from the gallery", () => {
  const r = lakeside("167");
  const p = r.stations[0]!;
  const b = (x: number, z: number) => ((p.yaw + Math.atan2(x - p.x, p.z - z)) * 180) / Math.PI;
  expect(b(0.206, -5.91)).toBeCloseTo(16, 0);
  expect(Math.abs(b(0, 11.87) - 177)).toBeLessThan(1.5);
  expect(r.walkStart?.x).toBe(1.298);
  expect(r.walkStart?.z).toBe(2.811);
  const eye = p.floor + r.eyeHeight;
  const end = p.floor - 4.36 + 1.106;
  expect(eye + ((end - eye) * (6.53 - p.z)) / (11.87 - p.z)).toBeGreaterThan(p.floor + 0.1);
  expect(r.pieces.some((v) => v.z < -10 && v.finish === "ivory" && v.y > 5 && v.roll !== 0)).toBe(
    true,
  );
  expect(r.pieces.some((v) => v.z > 1 && v.finish === "ivory" && v.y > 5 && v.roll !== 0)).toBe(
    true,
  );
});

test("VT169 reverse and VT173: two panes and a dark continuous cap close the lake end only", () => {
  for (const id of ["165", "166", "167"]) {
    const stage = lakeside(id);
    const side = stage.pieces.find(
      (p) => p.finish === "glass" && Math.abs(p.x - 1.523) < 0.01 && p.d > 5.3,
    )!;
    const end = side.z + side.d / 2;
    const panes = stage.pieces.filter(
      (p) => p.finish === "glass" && Math.abs(end - p.z) < 0.025 && p.h > 1 && p.d < 0.04,
    );
    expect(panes).toHaveLength(2);
    expect(panes.map((p) => Math.sign(p.x)).sort()).toEqual([-1, 1]);
    expect(
      panes.every(
        (p) => Math.abs(Math.abs(p.x) - p.w / 2) < 0.008 && Math.abs(p.y - side.y) < 0.01,
      ),
    ).toBe(true);
    expect(
      stage.pieces.some(
        (p) =>
          p.finish === "graphite" &&
          Math.abs(end - p.z) < 0.025 &&
          p.w > 3 &&
          p.d < 0.065 &&
          p.h < 0.05 &&
          p.y > side.y + 0.54,
      ),
    ).toBe(true);
    if (id === "165") {
      // There is still a continuous path from the tripod almost to the glass.
      for (let z = -5; z < end - 0.39; z += 0.05)
        expect(accessible(stage, 0, z, 0.657)).not.toBeNull();
      expect(stage.stops.some((p) => p.w > 3 && p.d < 0.06 && Math.abs(p.z - end) < 0.025)).toBe(
        true,
      );
      expect(accessible(stage, 0, end - 0.22, 0.657)).toBeNull();
    }
  }
});
