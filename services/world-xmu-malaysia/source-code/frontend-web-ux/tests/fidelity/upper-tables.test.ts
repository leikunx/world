import { expect, test } from "bun:test";
import { upper } from "../../src/indoor/upper";
import { type Stand, rad } from "../../src/indoor/layout";
import { accessible, spawn } from "../../src/indoor/motion";
const deck = upper("088");
const medical = upper("090"),
  study = upper("094");
function bearing(from: Stand, target: { x: number; z: number }, az: number, inset = 0) {
  const offset = Math.atan2(target.x - from.x, from.z - target.z) + from.yaw + rad(inset - az);
  return Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset)));
}
test("VT053 and VT057: the two labelled approaches face each other, with the original walk intact", () => {
  const m = medical.stations[0]!,
    table = study.stations[0]!;
  expect(bearing(m, table, -167.181)).toBeLessThan(rad(6));
  expect(bearing(table, m, -37.016)).toBeLessThan(rad(6));
  expect(bearing(table, deck.stations[1]!, -110.811)).toBeLessThan(rad(6));
  expect(bearing(table, { x: -0.078, z: -16.624 }, -168.554)).toBeLessThan(rad(8));
  expect(accessible(study, table.x, table.z)).toBe(0);
  expect(spawn(study)).toMatchObject({ x: -5.416, z: -15.708, yaw: rad(172) });
  expect(spawn(medical)).toMatchObject({ x: -10.145, z: 0.822, yaw: rad(177) });
});
test("VT050: visitors can walk in from the outer viewpoint and see the shelf end at the marked angle", () => {
  const m = medical.stations[0]!,
    entry = deck.stations[3]!;
  expect(entry.x - m.x).toBeGreaterThan(2);
  expect(bearing(entry, m, 31.178, -7)).toBeLessThan(rad(5));
  for (let i = 0; i <= 32; i++)
    expect(
      accessible(deck, entry.x + ((m.x - entry.x) * i) / 32, entry.z + ((m.z - entry.z) * i) / 32),
    ).toBe(0);
});
test("VT048: a reading table and five dark chairs fit between the technology end boards", () => {
  const bay = deck.pieces.filter((p) => p.x > 2.4 && p.x < 5.23 && p.z < -13.2 && p.z > -16.05);
  const top = bay.find((p) => p.form === "drum" && p.finish === "maple" && p.w > 1);
  expect(top).toBeDefined();
  expect(bearing(deck.stations[1]!, top!, -140, 22)).toBeLessThan(rad(19));
  const chairs = bay.filter((p) => p.finish === "mesh" && p.w > 0.37 && p.h > 0.32);
  expect(chairs).toHaveLength(5);
  for (const p of [top!, ...chairs]) expect(accessible(deck, p.x, p.z)).toBeNull();
  for (let x = 0.78; x < 5.6; x += 0.04) expect(accessible(deck, x, -12.961)).toBe(0);
});

test("VT050 and VT053: a cross aisle separates the short bookcases from the flag side", () => {
  for (const z of [-1.94, 0, 1.94, 3.88]) {
    const ends = deck.pieces.filter(
      (p) =>
        p.finish === "veneer" && p.h > 1.94 && Math.abs(p.z - z) < 0.04 && p.x > -9.1 && p.x < -6.6,
    );
    expect(ends).toHaveLength(2);
    expect(Math.abs(ends[0]!.x - ends[1]!.x)).toBeGreaterThan(1.6);
    for (const p of ends) expect(accessible(deck, p.x, p.z)).toBeNull();
  }
  for (let x = -9.97; x < -6.89; x += 0.035) expect(accessible(deck, x, 0.97)).toBe(0);
  for (let z = -6; z < 5.52; z += 0.04) expect(accessible(deck, -10.145, z)).toBe(0);
});
test("VT057: wood-backed lower bays and a second row of visible books flank the gap", () => {
  const between = deck.pieces.filter(
    (p) => p.x < -1.21 && p.x > -10.15 && p.z < -10.5 && p.z > -12.67,
  );
  for (const side of [-1, 1]) {
    const group = between.filter((p) => (p.x + 6.892) * side > 0);
    expect(group.some((p) => p.finish === "walnut" && p.y < 0.68 && p.h > 0.7 && p.w > 0.58)).toBe(
      true,
    );
    expect(group.some((p) => p.finish === "oak" && p.y > 1.95 && p.w > 0.57)).toBe(true);
    expect(group.some((p) => p.finish.startsWith("spines") && p.y > 1.39)).toBe(true);
  }
  for (let z = -10; z > -12.7; z -= 0.05) expect(accessible(deck, -6.858, z)).toBe(0);
});
