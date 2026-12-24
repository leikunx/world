import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { gymEntry } from "../src/gym-entry";
import {
  gym as g,
  gymGround,
  gymPreview,
  gymTreads,
  summit,
  threshold,
  upperStart,
} from "../src/gym-plan";
import { Builder, type Library } from "../src/kit";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { findPlace } from "../src/site";

function parts(low: boolean, preview = false) {
  const names = ["stone", "plain", "glass", "clear", "lantern", "roof"];
  const materials = Object.fromEntries(names.map((name, id) => [name, { id, name }]));
  const b = new Builder({ materials } as unknown as Library, low);
  let sign = "";
  if (preview) gymPreview(b);
  else
    gymEntry(b, (letter) => {
      sign += letter;
      return "plain";
    });
  if (!preview) expect(sign).toBe("怀求体育馆");
  const rows = [];
  for (const { mat, shape, matrices } of b.items.values()) {
    for (const m of matrices) {
      const center = new Vector3().setFromMatrixPosition(m);
      const dimensions = new Vector3().setFromMatrixScale(m);
      expect(m.elements.every(Number.isFinite)).toBeTrue();
      expect(Math.min(dimensions.x, dimensions.y, dimensions.z)).toBeGreaterThan(0);
      rows.push({ shape, center, dimensions, material: mat.name });
    }
  }
  return rows;
}

test("two granite flights and level landings agree with both Sculta detail levels and the distant shell", () => {
  expect(gymTreads).toHaveLength(22);
  expect(gymGround(g.x, g.start - 0.01)).toBeUndefined();
  expect(gymGround(g.x, g.door + 0.01)).toBeUndefined();
  expect(gymGround(g.x + g.half + 0.01, summit)).toBeUndefined();
  expect(gymGround(g.x, 8.94)).toBeCloseTo(2.2);
  expect(gymGround(g.x, summit)).toBeCloseTo(3.18);
  for (const [low, preview] of [
    [true, true],
    [true, false],
    [false, false],
  ] as const) {
    const all = parts(low, preview);
    const stairs = all.filter(
      (r) =>
        r.shape === "block" &&
        Math.abs(r.dimensions.x - 2 * g.half) < 0.0001 &&
        r.material === "stone",
    );
    expect(stairs).toHaveLength(22);
    for (const [i, t] of gymTreads.entries()) {
      const m = stairs[i]!;
      expect(m.center.z - m.dimensions.z / 2).toBeCloseTo(t.from);
      expect(m.center.z + m.dimensions.z / 2).toBeCloseTo(t.to);
      for (const x of [g.x - 8.1, g.x, g.x + 8.1]) {
        for (const z of [t.from + 0.001, t.to - 0.001]) {
          expect(allowed(x, z)).toBeTrue();
          expect(surface(x, z)).toBeCloseTo(m.center.y + m.dimensions.y / 2, 5);
        }
      }
    }
    if (!preview) {
      expect(all.filter((r) => r.material === "clear").length).toBeGreaterThanOrEqual(32);
      const lights = all.filter((r) => r.material === "lantern");
      expect(lights.filter((r) => r.center.z < g.door)).toHaveLength(20);
      expect(lights.filter((r) => r.center.z > g.door)).toHaveLength(low ? 0 : 10);
    }
  }
});

test("three approaches remain walkable while beds, the glazing and the canopy block movement", () => {
  const place = findPlace("gym")!;
  expect(allowed(place.x, place.z)).toBeTrue();
  for (const sign of [-1, 1]) {
    const x = g.x + sign * g.bed;
    expect(allowed(x, upperStart - 0.55)).toBeTrue();
    expect(allowed(x, upperStart + 0.2)).toBeFalse();
    expect(allowed(x, summit + 0.55)).toBeTrue();
    expect(allowed(g.x + sign * (g.half + 1), g.frame + 0.8)).toBeFalse();
    expect(allowed(g.x + sign * g.half, g.start + 1)).toBeFalse();
  }
  for (const x of [g.x - 8.1, g.x, g.x + 8.1]) {
    const state = { ...initial(place), x, z: g.start - 0.3, yaw: Math.PI };
    for (let i = 0; i < 105; i++) move(state, 0.02, 1, 0, 0);
    expect(state.z).toBeGreaterThan(summit + 0.8);
    expect(state.z).toBeGreaterThan(g.door + 0.9);
    expect(surface(state.x, state.z)).toBeCloseTo(threshold);
    expect(allowed(x, g.door)).toBeTrue();
    expect(allowed(g.x + 2.7, g.door)).toBeFalse();
    expect(readSave(JSON.stringify({ v: 1, ...state }))).toEqual(state);
    expect(landOrFly(state)).toBeFalse();
    for (let i = 0; i < 105; i++) move(state, 0.02, -1, 0, 0);
    expect(state.z).toBeLessThan(g.start);
  }
});
