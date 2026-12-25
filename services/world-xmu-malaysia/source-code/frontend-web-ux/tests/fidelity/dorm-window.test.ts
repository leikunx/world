import { expect, test } from "bun:test";
import { residence } from "../../src/indoor/residence";
import { accessible, spawn } from "../../src/indoor/motion";

test("VT159 looks through a clear passage to the end window, with the basin under the side mirror", () => {
  const a = residence("158");
  const mirror = a.pieces.find((k) => k.finish === "mirrorWall")!;
  expect(mirror.x).toBeLessThan(-1.62);
  expect(mirror.yaw).toBeCloseTo(Math.PI / 2, 7);
  expect(a.pieces.some((b) => b.finish === "glass" && b.z < -4.2 && b.w > 1.75)).toBe(true);
  expect(a.pieces.some((b) => b.finish === "black" && b.w > 1.42 && b.x < -1.29 && b.y < 1)).toBe(
    true,
  );
  expect(a.pieces.filter((b) => b.finish === "glass" && b.x > 0.4 && b.z < -2.5)).toHaveLength(0);
  for (let j = 0; j <= 44; j++) expect(accessible(a, -0.124, 0.732 - 0.105 * j)).toBe(0);
  expect(accessible(a, -0.124, -4.25)).toBeNull();
  expect(accessible(a, -1.468, -3.414)).toBeNull();
  expect(accessible(a, 1.11, -3.927)).toBeNull();
  for (const index of [0, 1]) expect(spawn(a, index).floor).toBe(0);
  // A different room type has another sink orientation, not a shared flip.
  const other = residence("157");
  expect(other.pieces.find((b) => b.finish === "mirrorWall")?.z).toBeLessThan(-4.11);
});

test("the silhouettes visible through the wash area window reach the ground", () => {
  const room = residence("158");
  const facades = room.pieces.filter((p) => p.z < -6 && p.finish === "linen");
  const site = room.pieces.find((p) => p.finish === "putty" && p.z < -5 && p.w > 6 && p.y < 0);
  expect(facades.length).toBeGreaterThan(0);
  expect(site).toBeDefined();
  for (const p of facades) {
    expect(p.y - p.h / 2).toBeLessThanOrEqual(site!.y + site!.h / 2);
    expect(Math.abs(p.x - site!.x) + p.w / 2).toBeLessThan(site!.w / 2);
    expect(Math.abs(p.z - site!.z) + p.d / 2).toBeLessThan(site!.d / 2);
  }
  expect(room.levels.some((p) => p.z < -5)).toBe(false);
});
