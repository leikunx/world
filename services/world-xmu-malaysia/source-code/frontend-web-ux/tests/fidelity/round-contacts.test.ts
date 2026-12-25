import { expect, test } from "bun:test";
import { foyer } from "../../src/indoor/foyer";
import { advance, accessible } from "../../src/indoor/motion";
import { Layout } from "../../src/indoor/layout";

test("a nearly perpendicular approach from the right-hand hall stops at the circular footing at every frame rate", () => {
  const scene = foyer("175");
  for (const ms of [16, 33, 64, 75, 96, 120]) {
    const p = { x: 5.63361, z: 0.13928, floor: 0, pitch: -0.17, yaw: 1.86273 };
    let still = 0;
    for (let i = 0; i < Math.ceil(3100 / ms); i++) {
      if (advance(scene, p, 1, 0, ms / 1000)) still = 0;
      else still++;
      expect(accessible(scene, p.x, p.z)).toBe(0);
    }
    expect(still).toBeGreaterThanOrEqual(3);
    expect(p.x).toBeGreaterThan(3.48);
    expect(p.z).toBeLessThan(0.916);
    const gap = Math.hypot(p.x - 2.713, p.z - 0.916) - 1.235 / 2;
    expect(gap).toBeGreaterThanOrEqual(0.2797);
    expect(gap).toBeLessThanOrEqual(0.317);
  }
});
test("off-centre movement still slides past a column and a visitor can back away", () => {
  const scene = new Layout("sample", 8, 8, 4);
  scene.floor("oak", 0, 0, 8, 8, 0);
  scene.pillar("chalk", 0, 0, 1.13);
  scene.barrier(-1, 2, 2, 2, 0, true, 4, 2.2);
  const p = { x: 0.912, z: 1.7, floor: 0, pitch: 0, yaw: 0.17 };
  for (let i = 0; i < 32; i++) advance(scene, p, 1, 0, 0.06);
  expect(p.z).toBeLessThan(-0.64);
  const q = { x: 0, z: 1.71, floor: 0, pitch: 0, yaw: 0 };
  for (let i = 0; i < 18; i++) advance(scene, q, 1, 0, 0.05);
  expect(advance(scene, q, -1, 0, 0.06)).toBe(true);
  expect(q.z).toBeGreaterThan(0.95);
});
