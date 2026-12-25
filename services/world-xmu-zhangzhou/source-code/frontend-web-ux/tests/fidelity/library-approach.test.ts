import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { distance, type Point } from "../../src/survey";
import { rows, lanes, end, plaza, planter } from "../../src/library-approach";
import { expandLandmark } from "../../src/landmark-format";
import { readApproach } from "../../src/approach-geometry";
import type { Kit } from "../../src/kit";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const walks = [517, 941, 1321, 9299911].map((seed) => {
  const plants = plantings(land, seed);
  return { plants, nav: new Navigation(land, plants) };
});

function follow(j: Journey, goal: Point) {
  for (let i = 0; i < 450 && distance(goal, j.eye) > 0.104; i++) {
    j.eye.yaw = Math.atan2(goal.x - j.eye.x, j.eye.z - goal.z);
    const prev = j.feet;
    j.tick({ ...neutral(), forward: 1 });
    expect(Math.abs(j.feet - prev)).toBeLessThanOrEqual(0.170001);
  }
  expect(distance(goal, j.eye)).toBeLessThan(0.106);
}

test("two open ramp returns meet the terrace without a jump or a walk through a parapet", () => {
  for (const { nav } of walks)
    for (const s of [-1, 1]) {
      const path = rows.slice(0, -1).map((p) => ({ x: s * (p.x + lanes / 2), z: end(p) }));
      const start = { x: s * 36.66, z: 24 };
      path.unshift(start);
      path.push({ x: s * 23.08, z: 5.77 }, { x: s * 15.7, z: 6.07 }, { x: s * 4.6, z: 6.1 });
      const j = new Journey(nav);
      expect(j.moveTo(start, 0)).toBe(true);
      expect(distance(j.eye, start)).toBeLessThan(0.001);
      for (const p of path) follow(j, p);
      expect(j.feet).toBe(3.06);
      const back = new Journey(nav);
      expect(back.restore(j.serialize())).toBe(true);
      for (const p of path.reverse()) follow(back, p);
      expect(back.feet).toBe(0);
      for (const p of rows.slice(0, -1)) {
        expect(nav.support(s * (p.x + lanes - 0.15), end(p), p.slope)).toBeNull();
        expect(nav.support(s * (p.x + 0.12), end(p), p.slope)).toBeNull();
      }
    }
});

test("all three flights are continuous across the centre and both side lines", () => {
  for (const { nav, plants } of walks) {
    for (const x of [-17, -7, 0, 7, 17]) {
      const j = new Journey(nav);
      expect(j.moveTo({ x, z: 28 }, 0)).toBe(true);
      expect(distance(j.eye, { x, z: 28 })).toBeLessThan(0.001);
      const levels = new Set<number>();
      for (let i = 0; i < 330 && j.eye.z > 9; i++) {
        levels.add(j.feet);
        j.tick({ ...neutral(), forward: 1 });
      }
      expect(j.eye.z).toBeLessThan(9.01);
      expect([...levels]).toEqual([0, ...rows.slice(0, 18).map((p) => p.level)]);
      follow(j, { x, z: 28 });
      expect(j.feet).toBe(0);
    }
    const shrubs = plants.filter((p) => p.z > 10 && p.z < 22 && Math.abs(p.x) < 38);
    expect(shrubs).toHaveLength(32);
    for (const p of shrubs) {
      const x = Math.abs(p.x);
      if (x < 16) {
        expect(Math.hypot(x - planter[0], p.z - planter[1])).toBeLessThan(planter[2]);
        expect(p.y).toBeCloseTo(3.775);
      } else {
        const i = rows.findIndex((r) => end(r) <= p.z);
        const band = Math.floor((i - 1) / 3);
        const mid = (rows[3 * band]!.x + rows[3 * band + 3]!.x) * 0.5;
        expect(mid - x).toBeGreaterThan(0.14);
        expect(mid - x).toBeLessThan(4.1);
        expect(p.y).toBeCloseTo((band + 1) * 0.51 + 0.474);
      }
      expect(nav.support(p.x, p.z, land.elevation(p.x, p.z))).toBeNull();
    }
  }
});

// Trace directly through the two meshes delivered to the browser. The
// landings, not just the stair nosings, must support the same foot level.
test("white and compressed models agree with the walking surface on all flights and ramps", async () => {
  const probes: { x: number; z: number; feet: number }[] = [];
  for (let i = 0; i < 24; i++) {
    const a = rows[i]!,
      b = rows[i + 1]!;
    for (const x of [-19.2, -7, 0, 7, 19.2]) {
      const z = (a.z + b.z) / 2 - (x * x) / 270;
      expect(plaza(x, z)).toBeCloseTo(a.level, 5);
      probes.push({ x, z, feet: a.level });
    }
    for (const s of [-1, 1])
      for (const d of [1.375, 2.68, 3.47]) {
        const x = s * ((a.x + b.x) / 2 + d),
          z = (end(a) + end(b)) / 2;
        const feet = (a.slope + b.slope) / 2;
        expect(plaza(x, z)).toBeCloseTo(feet, 5);
        probes.push({ x, z, feet });
      }
  }
  type V = [number, number, number];
  function sample(index: ArrayLike<number>, v: (i: number) => V, top: number[]) {
    for (let i = 0; i < index.length; i += 3) {
      const [x, y, z] = v(index[i]!);
      if (y > 5 || z < 1) continue;
      const [u, h, r] = v(index[i + 1]!),
        [w, g, t] = v(index[i + 2]!);
      const d = (u - x) * (t - z) - (w - x) * (r - z);
      if (Math.abs(d) < 1e-7) continue;
      const x0 = Math.min(x, u, w),
        x1 = Math.max(x, u, w),
        z0 = Math.min(z, r, t),
        z1 = Math.max(z, r, t);
      for (let q = 0; q < probes.length; q++) {
        const p = probes[q]!;
        if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
        const a = ((p.x - x) * (t - z) - (p.z - z) * (w - x)) / d;
        const b = ((p.z - z) * (u - x) - (p.x - x) * (r - z)) / d;
        if (a >= 0 && b >= 0 && a + b <= 1)
          top[q] = Math.max(top[q]!, y + a * (h - y) + b * (g - y));
      }
    }
  }
  const high = probes.map(() => -Infinity),
    low = probes.map(() => -Infinity);
  const detailed = await expandLandmark(
    await Bun.file(new URL("../../src/assets/landmark-library.bin", import.meta.url)).arrayBuffer(),
  );
  const { step, positions: p } = detailed;
  sample(
    detailed.index,
    (i) => [
      detailed.x + p[4 * i]! * step,
      detailed.y + p[4 * i + 1]! * step,
      detailed.z + p[4 * i + 2]! * step,
    ],
    high,
  );
  const kit: Kit = new Map();
  readApproach(kit);
  for (const g of kit.values()) {
    const v = g.getAttribute("position");
    sample(
      g.getIndex()!.array,
      (i) => [80 * v.getX(i), 2 + 5 * v.getY(i), 13 + 28 * v.getZ(i)],
      low,
    );
  }
  for (const [i, p] of probes.entries()) {
    expect(low[i], JSON.stringify(p)).toBeCloseTo(p.feet, 4);
    expect(Math.abs(high[i]! - p.feet), JSON.stringify(p)).toBeLessThan(0.009);
  }
});
