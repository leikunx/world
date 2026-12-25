import { expect, test } from "bun:test";
import { upper } from "../../src/indoor/upper";
import { accessible, spawn } from "../../src/indoor/motion";

const r = upper("090");
test("VT050 and VT053 show a second striped flag beyond medicine, separate from VT054", () => {
  for (const side of [-1, 1]) {
    const behind = r.pieces.filter((p) => p.x * side > 21.85 && Math.abs(p.z) < 3.1);
    const red = behind.filter((p) => p.finish === "redCloth" && p.w > 3);
    expect(red).toHaveLength(7);
    expect(new Set(red.map((p) => p.y)).size).toBe(7);
    const field = behind.find((p) => p.finish === "blueCloth" && p.form === "box");
    expect(field).toBeDefined();
    expect(field!.z * side).toBeGreaterThan(red[0]!.z * side);
    expect(behind.some((p) => p.finish === "goldCloth" && p.form === "drum")).toBe(true);
    expect(behind.some((p) => p.finish === "day" && p.x * side > red[0]!.x * side)).toBe(true);
    expect(
      r.pieces.some(
        (p) =>
          p.finish === "glass" &&
          p.x * side > 21.8 &&
          p.x * side < red[0]!.x * side &&
          Math.abs(p.z) < 0.1,
      ),
    ).toBe(true);
  }
});

test("each flag faces a dark inset seat with a wood back, inside the glass balustrade", () => {
  for (const side of [-1, 1]) {
    const near = r.pieces.filter(
      (p) => p.x * side > 20.8 && p.x * side < 21.82 && Math.abs(p.z) < 1,
    );
    const back = near.find((p) => p.finish === "veneer" && p.h > 0.55 && p.w > 3);
    const pad = near.find((p) => p.finish === "black" && p.d > 0.4 && p.w > 3);
    expect(back).toBeDefined();
    expect(pad).toBeDefined();
    expect(pad!.y).toBeGreaterThan(0.34);
    expect(pad!.y).toBeLessThan(0.55);
    expect(side * (back!.x - pad!.x)).toBeGreaterThan(0.2);
    expect(accessible(r, pad!.x, pad!.z)).toBeNull();
  }
});

test("the reading corridors have space to pass the bays and turn back at the rail", () => {
  expect(spawn(upper("091")).x).toBeCloseTo(20.601, 3);
  for (let z = -11.5; z < 11.6; z += 0.064) {
    for (const side of [-1, 1]) expect(accessible(r, 19.687 * side, z)).toBe(0);
  }
  for (let x = -10.145; x >= -20.554; x -= 0.033) expect(accessible(r, x, 0.97)).toBe(0);
  expect(accessible(r, -21.364, 0.97)).toBeNull();
  expect(accessible(r, 21.364, 0)).toBeNull();
  expect(accessible(r, -22.45, 0.97)).toBeNull();
});
