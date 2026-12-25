import { test, expect } from "bun:test";
import { commons } from "../../src/indoor/commons";
import { accessible } from "../../src/indoor/motion";
const floor = commons("071");

test("the two pale doors in the book walls face outwards, south of the opening in both wings", () => {
  for (const s of [-1, 1]) {
    const signs = floor.pieces.filter(
      (p) =>
        p.text === "KELUAR" &&
        p.x * s > 17.5 &&
        p.x * s < 18.9 &&
        p.z < -3 &&
        Math.sin(p.yaw) * s > 0.999,
    );
    expect(signs.length).toBe(1);
    const door = signs[0]!;
    expect(accessible(floor, door.x, door.z)).toBeNull();
    for (let x = 16.8; x < 22; x += 0.07)
      expect(accessible(floor, s * x, s < 0 ? -2.73 : -2.38)).toBe(0);
    if (s === 1) expect(accessible(floor, 16.92, -2.73)).toBeNull();
    expect(
      floor.pieces.some(
        (p) =>
          p.x * s > 17.5 &&
          p.x * s < 18.9 &&
          p.z > 3 &&
          p.text === "KELUAR" &&
          Math.cos(p.yaw) < -0.999,
      ),
    ).toBe(true);
  }
});
test("four glazed end bays have solid thresholds, pulls, and a low exterior parapet beyond the entry", () => {
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const parts = floor.pieces.filter((p) => p.x * s > 24.5 && p.z * t > 23.99);
      expect(parts.some((p) => p.finish === "chrome" && p.h > 0.37 && p.y > 0.9)).toBe(true);
      expect(parts.some((p) => p.z * t > 28.5 && p.h > 0.6 && p.h < 1.5 && p.w > 1.32)).toBe(true);
      expect(parts.some((p) => p.x * s > 26.8 && p.y < 0.04 && p.d > 0.83)).toBe(true);
      expect(parts.some((p) => p.finish === "glass" && p.y > 1.15 && p.h > 2)).toBe(true);
      for (let x = 22.8; x < 26.4; x += 0.07) expect(accessible(floor, s * x, t * 25.01)).toBe(0);
      for (const z of [24.21, 24.98, 25.9]) expect(accessible(floor, s * 26.723, t * z)).toBeNull();
      for (const x of [24.88, 25.23, 26.41])
        expect(accessible(floor, s * x, t * 26.253)).toBeNull();
      expect(accessible(floor, s * 25.528, t * 23.822)).toBeNull();
      for (const x of [21.9, 22.9, 23.81]) expect(accessible(floor, s * x, t * 28.414)).toBeNull();
      // Only two of these signs are legible in reverse views VT033 and 035.
      expect(parts.some((p) => p.text?.includes("CLOSED"))).toBe(s * t > 0);
    }
});

test("the tables closest to the four short end windows face the rooms across the aisle", () => {
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const wood = floor.pieces.filter(
        (p) =>
          p.x * s > 22.84 &&
          p.z * t > 18.47 &&
          p.z * t < 23.28 &&
          p.w > 3 &&
          p.y > 0.71 &&
          p.y < 0.79 &&
          Math.abs(Math.cos(p.yaw)) > 0.99,
      );
      expect(wood.some((p) => p.z * t < 21)).toBe(true);
      expect(wood.some((p) => p.z * t > 21)).toBe(true);
      for (let z = 13.4; z < 25; z += 0.057) expect(accessible(floor, s * 22.075, t * z)).toBe(0);
    }
  const partition = floor.pieces.filter(
    (p) => p.x < -17.9 && p.x > -21.3 && p.z < -15 && p.z > -18.2,
  );
  expect(partition.some((p) => p.finish === "veneer" && p.h > 0.72)).toBe(true);
  expect(partition.some((p) => p.finish === "sage" && p.h > 1)).toBe(true);
  expect(partition.some((p) => p.form === "drum" && p.w > 1.1)).toBe(true);
});
test("the study and quiet rooms have a usable cross aisle behind the stacks", () => {
  for (const t of [-1, 1]) {
    for (let x = 1.64; x < 9.08; x += 0.038) expect(accessible(floor, -t * x, t * 21.29)).toBe(0);
    const frame = floor.pieces.filter(
      (p) => p.x * -t > 4 && p.x * -t < 9.53 && p.z * t > 20.357 && p.z * t < 21,
    );
    expect(frame.some((p) => p.finish === (t === 1 ? "frost" : "sage"))).toBe(true);
    expect(accessible(floor, -6.219 * t, 20.62 * t)).toBeNull();
  }
});

test("the short return windows and the bookcase ends leave the glazed meeting doors exposed", () => {
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const end = floor.pieces.filter(
        (p) => p.x * s > 18.4 && p.x * s < 21.4 && p.z * t > 20.7 && p.z * t < 21.3,
      );
      expect(end.some((p) => p.finish === "chrome" && p.h > 0.69 && p.x * s > 19.83)).toBe(true);
      expect(end.some((p) => p.finish === "glass" && p.w > 2 && p.h > 2)).toBe(true);
      for (const x of [19.895, 20.8]) expect(accessible(floor, s * x, 20.949 * t)).toBeNull();
      const signs = floor.pieces.filter(
        (p) => p.text?.includes("BOOKS") && p.x * s > 18 && p.z * t > 21,
      );
      expect(signs).toHaveLength(1);
      expect(signs[0]!.text).toContain(s < 0 && t < 0 ? "中文图书" : "西文图书");
      expect(signs[0]!.z * t).toBeGreaterThan(23);
      expect(signs[0]!.y - signs[0]!.h / 2).toBeGreaterThan(2.162);
    }
});
test("both course reserve entrances have a lit head over open timber shelves", () => {
  for (const s of [-1, 1]) {
    const head = floor.pieces.filter(
      (p) => p.x * s > 3 && p.x * s < 3.8 && p.z > 17 && p.z < 18 && p.y > 2.7 && p.y < 3.5,
    );
    expect(head.some((p) => p.finish === "warm" && p.h > 0.08 && p.w > 2.9 && p.x * s < 3.55)).toBe(
      true,
    );
    // At x = 5.548 the centre stack starts. The player radius is 0.28.
    for (let x = 2.2; x < 5.26; x += 0.04) expect(accessible(floor, s * x, 17.66)).toBe(0);
    expect(accessible(floor, s * 5.28, 17.66)).toBeNull();
  }
});
