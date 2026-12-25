import { expect, test } from "bun:test";
import { commons } from "../../src/indoor/commons";
import { accessible } from "../../src/indoor/motion";
const r = commons("071");

test("VT020 and VT021: circulation sits opposite the new-book display", () => {
  const words = r.pieces.filter((p) => p.text?.includes("CIRCULATION COUNTER"));
  expect(words).toHaveLength(1);
  const sign = words[0]!;
  expect(sign.x).toBeLessThan(-4);
  expect(sign.z).toBeGreaterThan(12);
  const monitors = r.pieces.filter((p) => p.finish === "screen" && p.z > 10 && p.z < 14);
  expect(monitors.length).toBeGreaterThanOrEqual(2);
  expect(monitors.every((p) => p.x < -3)).toBe(true);
  const covers = r.pieces.filter(
    (p) =>
      p.x > 4.3 &&
      p.x < 10.12 &&
      p.z > 10 &&
      p.z < 14 &&
      p.y > 1 &&
      p.h > 0.177 &&
      p.h < 0.44 &&
      Math.abs(p.pitch) > 0.1,
  );
  expect(covers.length).toBeGreaterThanOrEqual(8);
  expect(
    r.pieces.some(
      (p) => p.finish === "ivory" && p.form === "drum" && p.x > 4 && p.z > 11 && p.z < 14,
    ),
  ).toBe(true);
});
test("the central walkway, both desk queues and aisles toward the side wings stay open", () => {
  for (const x of [-9.273, 9.284]) {
    for (let z = 0; z < 9.213; z += 0.075) expect(accessible(r, x, z)).toBe(0);
  }
  for (let x = -9.273; x <= 9.284; x += 0.075) expect(accessible(r, x, 9.212)).toBe(0);
  for (const [x, z] of [
    [5.756, 12.53],
    [-6.485, 12.55],
  ] as const) {
    for (let approach = 9.212; approach < 11.425; approach += 0.05)
      expect(accessible(r, x, approach)).toBe(0);
    expect(accessible(r, x, z)).toBeNull();
  }
});

test("VT020, VT047: three receding gallery rails under a smaller spoke skylight", async () => {
  const { upper } = await import("../../src/indoor/upper");
  const { gallery } = await import("../../src/indoor/exhibition");
  for (const court of [r, upper("088"), gallery("061")]) {
    const high = court.pieces.filter((p) => p.y > court.height + 1.5);
    const rim = high.filter((p) => p.form === "drum" && p.finish === "day" && p.w > 5 && p.w < 10);
    expect(rim).toHaveLength(1);
    const peak = rim[0]!.y;
    const glass = high.filter((p) => p.finish === "glass" && p.h > 0.9 && p.y > peak - 12);
    expect(new Set(glass.map((p) => p.y)).size).toEqual(3);
    expect(high.filter((p) => p.finish === "steel" && p.w > 5 && p.y > peak - 0.4)).toHaveLength(9);
    expect(court.stops.filter((s) => s.bottom >= court.height + 1.5)).toHaveLength(0);
  }
});
