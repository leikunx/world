import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { laterBend } from "../src/edition";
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
import { gymEastPaving, gymNorthWalk, gymStairPaving } from "../src/gym-walk";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import { findPlace } from "../src/site";

function parts(low: boolean, preview = false) {
  const names = ["stone", "plain", "glass", "clear", "lantern", "roof", "path", "brick"];
  const materials = Object.fromEntries(names.map((name, id) => [name, { id, name }]));
  const b = new Builder({ materials } as unknown as Library, low);
  let sign = "";
  if (preview) gymPreview(b);
  else
    gymEntry(b, (letter) => {
      sign += letter;
      return "plain";
    });
  if (!preview) expect(sign).toBe(laterBend ? "" : "怀求体育馆");
  const rows = [];
  for (const { mat, shape, matrices, colors } of b.items.values()) {
    for (const [i, m] of matrices.entries()) {
      const center = new Vector3().setFromMatrixPosition(m);
      const dimensions = new Vector3().setFromMatrixScale(m);
      expect(m.elements.every(Number.isFinite)).toBeTrue();
      expect(Math.min(dimensions.x, dimensions.y, dimensions.z)).toBeGreaterThan(0);
      rows.push({
        shape,
        center,
        dimensions,
        matrix: m,
        material: mat.name,
        color: colors[i]!.getHex(),
      });
    }
  }
  return rows;
}

test("the current court-facing wing has a blue low roof, brick walls and corner equipment at each detail", () => {
  for (const [low, preview] of [
    [true, true],
    [true, false],
    [false, false],
  ] as const) {
    const all = parts(low, preview);
    const roof = all.filter((r) => r.material === "roof" && r.color === 0x6193bd);
    expect(roof).toHaveLength(1);
    expect(roof[0]!.dimensions.x).toBeLessThan(g.span);
    expect(roof[0]!.dimensions.z).toBeGreaterThan(g.back - g.door);
    expect(roof[0]!.center.y).toBeLessThan(15);

    const wall = all.filter(
      (r) =>
        r.material === "brick" &&
        r.color === 0x996052 &&
        r.dimensions.y > 10 &&
        r.center.z > g.back - 0.15,
    );
    expect(wall).toHaveLength(2);
    expect(wall[0]!.center.x).toBeLessThan(g.x - g.span / 2);
    expect(wall[1]!.center.x).toBeGreaterThan(g.x + g.span / 2);

    const units = all.filter((r) => r.color === 0xc3c5bd && r.center.y > g.height);
    expect(units).toHaveLength(6);
    for (const unit of units) {
      expect(unit.center.x - unit.dimensions.x / 2).toBeGreaterThan(
        roof[0]!.center.x + roof[0]!.dimensions.x / 2,
      );
      expect(unit.center.z).toBeGreaterThan(g.door);
      expect(unit.center.z).toBeLessThan(g.back);
    }
  }
});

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

test("the north passage clears the foot of the gym steps and reaches the field landing in both directions", () => {
  const east = [-6.38, 6.06] as const;
  const west = [-61.57, -2] as const;
  expect(gymNorthWalk).toHaveLength(3);
  expect(gymNorthWalk[0][1]).toBe(gymNorthWalk[1][1]);
  const waypoints = [east, ...gymNorthWalk, west];
  const place = findPlace("gym")!;
  for (const route of [waypoints, [...waypoints].reverse()]) {
    const [x, z] = route[0]!;
    const state = { ...initial(place), x, z };
    let floor = surface(x, z);
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1]!;
      const [bx, bz] = route[i]!;
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.075);
      for (let j = 1; j <= steps; j++) {
        const t = j / steps;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        if (!footstep(state, x, z)) throw Error(`Blocked at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        const next = surface(x, z);
        expect(Math.abs(next - floor)).toBeLessThanOrEqual(0.06);
        floor = next;
      }
    }
  }
});

test("court-side edge and stair paving line up without a raised joint", () => {
  const [straight, ramp, turn, west] = gymStairPaving;
  expect(gymEastPaving.z - gymEastPaving.width / 2).toBeCloseTo(straight.z - straight.width / 2, 6);
  const toeOverlap = straight.z + straight.width / 2 - g.start;
  expect(toeOverlap).toBeGreaterThanOrEqual(0);
  expect(toeOverlap).toBeLessThan(0.02);
  for (const [low, preview] of [
    [true, true],
    [true, false],
    [false, false],
  ] as const) {
    const paving = parts(low, preview).filter((r) => r.material === "path");
    expect(paving).toHaveLength(gymStairPaving.length);
    paving.forEach((slab, i) => expect(slab.dimensions.z).toBeCloseTo(gymStairPaving[i]!.width));
    const top = (i: number, end = 0) => new Vector3(end, 0.5, 0).applyMatrix4(paving[i]!.matrix);
    expect(top(0, 0.5).x).toBeCloseTo(gymEastPaving.x - gymEastPaving.length / 2, 6);
    expect(top(0, 0.5).y).toBeCloseTo(gymEastPaving.top, 6);
    expect(top(0, -0.5).distanceTo(top(1, 0.5))).toBeLessThan(0.001);
    expect(top(1, -0.5).distanceTo(top(2, 0.5))).toBeLessThan(0.001);
    const slope = top(1);
    expect(surface(slope.x, slope.z)).toBeCloseTo(slope.y, 6);
    const saved = { ...initial(findPlace("gym")!), x: slope.x, z: slope.z };
    expect(readSave(JSON.stringify({ v: 1, ...saved }))).toEqual(saved);
    expect(ramp.top).toBeGreaterThan(straight.top);
    expect(Math.abs(turn.top - west.top)).toBeLessThan(0.003);
    const landing = top(3, 0.5);
    expect(Math.abs(surface(landing.x, landing.z) - landing.y)).toBeLessThan(0.005);
  }
});

test("the low brick wing faces the courts, with paired bays and no duplicate glass portal", () => {
  for (const preview of [true, false]) {
    const all = parts(preview, preview);
    const face = all.filter(
      (p) =>
        p.material === "brick" &&
        p.center.z < g.canopy + 0.24 &&
        p.dimensions.x >= g.overhang &&
        p.center.y < g.lintel,
    );
    expect(face).toHaveLength(1);
    const bay = all.filter(
      (p) => p.material === "glass" && p.center.z < g.canopy && p.center.y >= 4.98,
    );
    expect(bay).toHaveLength(4);
    for (const side of [-1, 1]) {
      const windows = bay.filter((p) => (p.center.x - g.x) * side > 0);
      expect(windows).toHaveLength(2);
      const centres = windows.map((w) => w.center.y).sort((a, b) => a - b);
      expect(centres[0]).toBeCloseTo(5.995);
      expect(centres[1]).toBeCloseTo(9.975);
      expect(windows[0]!.center.x).toBeCloseTo(windows[1]!.center.x);
      expect(Math.abs(windows[0]!.center.y - windows[1]!.center.y)).toBeGreaterThan(
        windows[0]!.dimensions.y,
      );
    }
    expect(all.some((p) => p.shape === "curl" && p.center.z < g.door)).toBeFalse();
  }
});
