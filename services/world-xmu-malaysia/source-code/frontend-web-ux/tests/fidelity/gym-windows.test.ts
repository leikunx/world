import { expect, test } from "bun:test";
import { swimmingPool } from "../../src/indoor/pool";
import { trainingRoom } from "../../src/indoor/training";
import { accessible } from "../../src/indoor/motion";
const pool = swimmingPool("151");
const cardio = trainingRoom("153");
test("VT141 and VT142: the weight-room and cardio windows are diagonally opposite", () => {
  for (const sign of [-1, 1]) {
    const wall = pool.pieces.filter(
      (p) => p.finish === "glass" && sign * p.x > 16 && Math.abs(p.z) < 24 && p.h > 2.1,
    );
    expect(wall.length).toBeGreaterThanOrEqual(3);
    expect(wall.every((p) => p.z * sign < 0)).toBe(true);
    expect(
      pool.pieces.some((p) => p.finish === "greenCurtain" && sign * p.x > 16 && sign * p.z < 0),
    ).toBe(true);
    expect(pool.pieces.some((p) => p.finish === "black" && sign * p.x > 17 && sign * p.z < 0)).toBe(
      true,
    );
  }
  expect(
    pool.pieces.filter(
      (p) => p.finish === "iron" && p.x < -13 && p.h > 0.7 && p.w < 0.07 && p.z < 0,
    ).length,
  ).toBeGreaterThan(32);
  expect(
    pool.pieces.some((p) => p.x > 12 && p.z < 0 && p.finish === "ivory" && p.y > 1.8 && p.w > 1),
  ).toBe(true);
  for (let z = -24.9; z < 25; z += 0.042)
    for (const s of [-1, 1]) expect(accessible(pool, s * 11.461, z)).toBe(0);
});
test("VT144: look through the double glass door to the pool but stop at the doors", () => {
  const glazed = cardio.pieces.filter((p) => p.finish === "glass" && p.x < -5 && p.h > 2);
  expect(glazed.some((p) => Math.abs(p.z + 6.614) < 0.72)).toBe(true);
  expect(
    cardio.pieces.filter((p) => p.finish === "day" && Math.abs(p.x + 5.46) < 0.2 && p.z < 8),
  ).toHaveLength(0);
  expect(cardio.pieces.some((p) => p.x < -12 && p.w >= 19 && p.d > 45 && p.y <= 0)).toBe(true);
  const floats = cardio.pieces.filter(
    (p) => p.x < -12.5 && p.z < -2 && p.y > 0 && p.y < 0.13 && p.d > 2,
  );
  expect(new Set(floats.map((p) => p.x)).size).toBeGreaterThanOrEqual(7);
  for (let x = -0.2; x > -4.93; x -= 0.053) expect(accessible(cardio, x, -7.32)).toBe(0);
  expect(accessible(cardio, -5.38, -7.32)).toBeNull();
  expect(accessible(cardio, -6, -7.32)).toBeNull();
});
test("VT144: two running belts face the glass, cycles stand past the first column", () => {
  const belts = cardio.pieces.filter((p) => p.finish === "rubber" && p.x < -2 && p.d > 1.88);
  expect(belts.some((p) => p.z < -3.8 && p.z > -5)).toBe(true);
  expect(belts.some((p) => p.z < -2.7 && p.z > -3.8)).toBe(true);
  expect(cardio.pieces.some((p) => p.finish === "screen" && p.x < -4 && p.z < -3)).toBe(true);
  expect(
    cardio.pieces.some(
      (p) => p.finish === "iron" && p.form === "drum" && p.w > 0.7 && p.x < -2 && p.z > 2,
    ),
  ).toBe(true);
  expect(cardio.pieces.some((p) => p.finish === "rubber" && p.z < -8 && p.y > 1)).toBe(true);
});

test("VT142: both white chairs face the water and clear the line of piers", () => {
  const from = pool.stations.find((p) => p.photo === "VT142")!;
  const piers = pool.pieces.filter(
    (p) =>
      p.finish === "chalk" &&
      p.form === "drum" &&
      p.h > 3 &&
      Math.abs(p.x) > 12 &&
      Math.abs(p.x) < 13,
  );
  expect(piers.length).toBeGreaterThan(10);
  for (const [s, angle] of [
    [1, 3],
    [-1, -49],
  ] as const) {
    const seat = pool.pieces.find(
      (p) =>
        p.finish === "ivory" &&
        p.x * s > 12 &&
        p.x * s < 14 &&
        p.y > 1.6 &&
        p.y < 1.8 &&
        p.w > 1 &&
        p.d > 0.82,
    )!;
    expect(seat).toBeDefined();
    const yaw = Math.atan2(seat.x - from.x, from.z - seat.z) + from.yaw;
    expect(Math.abs((yaw * 180) / Math.PI - angle)).toBeLessThan(1.15);
    expect(accessible(pool, seat.x, seat.z)).toBeNull();
    const braces = pool.pieces.filter(
      (p) =>
        p.finish === "ivory" &&
        p.x * s > 12 &&
        p.x * s < 14 &&
        Math.abs(p.z - seat.z) < 0.55 &&
        p.d > 0.65 &&
        p.h < 0.13 &&
        p.y < 1.59,
    );
    expect(braces.length).toBeGreaterThanOrEqual(6);
    for (const p of [...braces, seat]) {
      const dx = p.x - from.x,
        dz = p.z - from.z;
      for (const b of piers) {
        const t = Math.max(
          0,
          Math.min(1, ((b.x - from.x) * dx + (b.z - from.z) * dz) / (dx * dx + dz * dz)),
        );
        expect(Math.hypot(from.x + t * dx - b.x, from.z + t * dz - b.z)).toBeGreaterThan(
          b.w / 2 + 0.12,
        );
      }
    }
  }
});
test("VT142: the three timber tables have air under the seats and braced frames", () => {
  const legs = pool.pieces.filter(
    (p) =>
      p.x > 13.21 &&
      p.x < 16 &&
      p.z > 1 &&
      p.z < 22 &&
      p.finish === "oak" &&
      Math.abs(p.pitch) > 0.12 &&
      p.h > 0.66,
  );
  expect(legs).toHaveLength(12);
  for (const z of [8.554, 13.894, 19.234]) {
    for (const x of [13.738, 14.556, 15.374]) expect(accessible(pool, x, z)).toBeNull();
    expect(accessible(pool, 14.556, z + 1.93)).toBe(0);
  }
});
