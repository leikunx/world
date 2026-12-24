import { expect, test } from "bun:test";
import { boxJunction, gateZ, zebraZ } from "../src/box-junction";
import { clear, spans, plants } from "../src/district/plan";

test("the gate hatching fits the opening avenue and both surveyed carriageways", () => {
  const lanes = spans.filter(
    ({ road, a, b }) => road.name === "书香路" && a[1] > gateZ !== b[1] > gateZ,
  );
  expect(lanes.map(({ road }) => road.id).sort()).toEqual([186035992, 389387467]);
  const sites = lanes.map(({ a, b, road }) => {
    const slope = (b[0] - a[0]) / (b[1] - a[1]);
    return { x: a[0] + (gateZ - a[1]) * slope, yaw: Math.atan(slope), w: road.width / 2 - 1, d: 7 };
  });
  for (const { x, yaw, w, d } of [{ x: 178.5, yaw: 0, w: 11.52, d: 8 }, ...sites]) {
    let left = 0,
      right = 0,
      edge = 0;
    boxJunction(
      (a, y, b, width, h, depth, angle, color) => {
        expect(y).toBeGreaterThan(0.085);
        expect(h).toBeGreaterThan(0);
        if (color === 0xddb35c) edge++;
        else if (angle > yaw) right++;
        else left++;
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const u = a - x + (i * width * Math.cos(angle) + j * depth * Math.sin(angle)) / 2;
            const v = b - gateZ + (j * depth * Math.cos(angle) - i * width * Math.sin(angle)) / 2;
            expect(Math.abs(u * Math.cos(yaw) - v * Math.sin(yaw))).toBeLessThan(w + 0.08);
            expect(Math.abs(v * Math.cos(yaw) + u * Math.sin(yaw))).toBeLessThan(d + 0.08);
            expect(gateZ + v).toBeLessThan(zebraZ - 3);
          }
      },
      x,
      gateZ,
      yaw,
      w,
      d,
    );
    expect(edge).toBe(4);
    expect(left).toBeGreaterThan(7);
    expect(left).toBe(right);
  }
});

test("no decorative tree or invisible trunk blocks the Shuxiang Road crossing", () => {
  expect(plants.some(({ x, z }) => x > 170 && x < 203 && Math.abs(z - zebraZ) < 3.2)).toBe(false);
  for (let x = 172; x <= 201; x += 0.25)
    for (let dz = -2.75; dz <= 2.75; dz += 0.25) expect(clear(x, zebraZ + dz, 0)).toBeTrue();
});
