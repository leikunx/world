import { test, expect } from "bun:test";
import { commons } from "../../src/indoor/commons";
import { accessible } from "../../src/indoor/motion";
const floor = commons("071");

test("VT023 observes two long low cases with angled ends across the south passage", () => {
  const parts = floor.stops.filter(
    (p) =>
      Math.abs(p.x) < 10.8 &&
      Math.abs(p.x) > 4 &&
      p.z < -10.4 &&
      p.z > -12.4 &&
      p.top < 1.19 &&
      p.w > 1.5,
  );
  for (const s of [-1, 1]) {
    const units = parts.filter((p) => p.x * s > 0);
    expect(units.length).toBeGreaterThanOrEqual(2);
    expect(new Set(units.map((p) => p.yaw)).size).toBeGreaterThan(1);
    for (const x of [4.689, 6.131, 7.56, 9.566]) {
      expect(accessible(floor, x * s, -9.29)).toBe(0);
      expect(accessible(floor, x * s, -11.52)).toBeNull();
    }
  }
});
test("J faces the knowledge mural, with filled upper magazine shelves above empty sloping compartments", () => {
  const board = floor.pieces.filter((p) => p.x < -12 && p.x > -17.86 && p.z > 3.27 && p.z < 3.85);
  expect(board.filter((p) => Math.abs(p.pitch) > 0.18 && p.w > 0.34 && p.h > 0.31)).toHaveLength(
    39,
  );
  for (const colour of ["redCloth", "blueCloth", "goldCloth"]) {
    const spines = board.filter((p) => p.finish === colour);
    expect(spines.length).toBeGreaterThan(42);
    expect(spines.every((p) => p.y > 1.29)).toBe(true);
  }
});
test("the public recesses at I and N stop at opaque rear surfaces", () => {
  for (const s of [-1, 1]) {
    const z = s < 0 ? -8.139 : 8.914;
    for (let x = 8.98; x <= 12.39; x += 0.033) expect(accessible(floor, s * x, z)).toBe(0);
    expect(accessible(floor, s * 13.487, z)).toBeNull();
    expect(accessible(floor, s * 12.137, z + s * 1.63)).toBeNull();
  }
});
