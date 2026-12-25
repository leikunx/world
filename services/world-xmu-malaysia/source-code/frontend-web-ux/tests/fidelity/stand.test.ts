import { expect, test } from "bun:test";
import { stand, terrace, aisles, passage } from "../../src/athletics";
import { inverse, local } from "../../src/survey";
import { support } from "../../src/landform";
import { Explorer, idle } from "../../src/player";
import { navigation } from "../../src/navigation";
import { plantSchedule } from "../../src/planting";

const plan = await Bun.file(
  new URL("../../src/assets/planting.bin", import.meta.url),
).arrayBuffer();
const { plants, obstacles } = plantSchedule(plan);
const nav = navigation(obstacles);
const level = terrace.rows * terrace.rise;

test("051, VT154: the field-facing wall stops a spectator and each stair remains usable", () => {
  for (const x of [-6.15, -3, 0, 3, 6.15]) {
    const visitor = new Explorer(nav, true);
    visitor.travel({ ...local(stand, x, -10), yaw: stand.yaw + Math.PI, pitch: 0 });
    for (let i = 0; i < 165; i++) visitor.update({ ...idle(), forward: 1 }, 1 / 60);
    expect(visitor.blocked).toBe(true);
    const q = inverse(stand, visitor);
    expect(Math.abs(q.x - x)).toBeLessThan(0.055);
    expect(q.z).toBeLessThan(terrace.front - 0.28);
    expect(q.z).toBeGreaterThan(terrace.front - 0.51);
    expect(visitor.feet).toBeCloseTo(0, 4);
    for (let i = 0; i < 120; i++) visitor.update({ ...idle(), forward: -1 }, 1 / 60);
    expect(inverse(stand, visitor).z).toBeLessThan(-10);
  }
  for (const x of aisles)
    for (let i = 0; i < terrace.rows; i++) {
      const p = local(stand, x, terrace.front + (i + 0.5) * terrace.step);
      expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
      expect(support(p.x, p.z)).toBeCloseTo((i + 1) * terrace.rise, 4);
    }
  expect(aisles.length).toBe(4);
  expect(passage).toBeGreaterThan(1.38);
});

test("051, VT154: a level upper gallery behind a continuous guard, one bin to the viewer’s right", () => {
  for (const x of [-6, 0, 6]) {
    for (const z of [-5.4, -3, 0.8]) {
      const p = local(stand, x, z);
      expect(support(p.x, p.z)).toBeCloseTo(level, 4);
      expect(nav.walk(p.x, p.z)).toBe(true);
    }
    const rail = local(stand, x, terrace.front + 0.1);
    expect(nav.walk(rail.x, rail.z)).toBe(false);
    expect(nav.air(rail.x, rail.z, level + 0.5)).toBe(false);
    expect(nav.air(rail.x, rail.z, level + 1.21)).toBe(true);
  }
  for (const x of [-9.91, 9.91]) {
    const p = local(stand, x, terrace.front - 0.24);
    expect(nav.walk(p.x, p.z)).toBe(x > 0);
  }
});

test("051: restores old stepped center saves on the same level deck or the approach to it", () => {
  for (const ride of ["walk", "bike", "fly"] as const)
    for (const x of [-6, 0, 6]) {
      const explorer = new Explorer(nav, true);
      for (let i = 0; i < terrace.rows; i++) {
        const z = terrace.front + (i + 0.5) * terrace.step;
        const feet = 2 * Math.ceil((i + 1) / 2) * terrace.rise;
        const save = { ...local(stand, x, z), feet, ride, yaw: 1.2, pitch: 0.31 };
        expect(explorer.restore(save)).toBe(true);
        expect(explorer.ride).toBe(ride);
        expect(explorer.yaw).toBeCloseTo(save.yaw, 4);
        const now = inverse(stand, explorer);
        expect(now.x).toBeCloseTo(x, 4);
        expect(now.z).toBeLessThan(1.85);
        expect(now.z).toBeGreaterThan(terrace.front - 0.76);
        expect(explorer.feet).toBeGreaterThanOrEqual(support(explorer.x, explorer.z) - 0.08);
        expect(nav.walk(explorer.x, explorer.z)).toBe(true);
        expect(explorer.restore(explorer.snapshot())).toBe(true);
      }
    }
});

test("051, VT156: both tree groups at the ends rise above the eaves behind the seating", () => {
  for (const side of [-1, 1]) {
    const behind = plants.filter((p) => {
      const { x, z } = inverse(stand, p);
      return p.type === "rain" && x * side > 25 && x * side < 54 && z > 2 && z < 30 && p.size > 12;
    });
    expect(behind.length).toBeGreaterThanOrEqual(3);
  }
});
