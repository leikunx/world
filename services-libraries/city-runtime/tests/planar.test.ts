import { expect, test } from "bun:test";
import { clamp, closest, inside, lerp, local, sample, transform, type Point } from "../src/planar";

test("the seeded layout sample preserves truncation and unsigned 32-bit wrapping", () => {
  expect([-17, 0, 1, 1.9, 4728, 4294967311].map((id) => sample(id) * 4294967296)).toEqual([
    3456494263, 2566123534, 3802493167, 3802493167, 3529363576, 3972660852,
  ]);
});

test("frames invert rotation and translation in the XZ plane", () => {
  const origin = { x: 2, z: -4 };
  for (const angle of [0, Math.PI / 2, -0.719, Math.PI]) {
    const [x, z] = transform(origin.x, origin.z, angle, 3, 7);
    const [u, v] = local(x, z, origin, angle);
    expect(u).toBeCloseTo(3, 12);
    expect(v).toBeCloseTo(7, 12);
  }
  expect(clamp(-2, -1, 3)).toBe(-1);
  expect(lerp(-5, 3, 1.5)).toBe(7);
});

test("segment distance handles zero length, endpoints and a projection inside the segment", () => {
  expect(closest(4, 5, [1, 1], [1, 1])).toBe(5);
  expect(closest(3, 4, [0, 0], [1, 0])).toBe(Math.hypot(2, 4));
  expect(closest(3, 4, [6, 0], [0, 0])).toBe(4);
});

test("the crossing test keeps the same half-open edges for both windings", () => {
  const ring: Point[] = [
    [0, 0],
    [2, 0],
    [2, 2],
    [0, 2],
  ];
  const points: Point[] = [...ring, [1, 1], [0, 1], [2, 1], [1, 0], [1, 2]];
  for (const polygon of [ring, [...ring].reverse(), [...ring, ring[0]!]]) {
    expect(points.map(([x, z]) => inside(x, z, polygon))).toEqual([
      true,
      false,
      false,
      false,
      true,
      true,
      false,
      true,
      false,
    ]);
  }
  expect(inside(1, 1, [])).toBeFalse();
});
