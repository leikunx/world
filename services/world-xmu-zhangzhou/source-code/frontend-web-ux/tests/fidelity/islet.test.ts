import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { local, toLocal, distance, type Point } from "../../src/survey";
import { islet, isletLevel } from "../../src/islet";
import { Navigation } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { planRoute, crossing } from "../../src/routes";

const data = await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer();
const land = new Land(decode(data));
const pose = (x: number, z: number) => {
  const p = local(islet, x, z);
  return { ...p, y: land.elevation(p.x, p.z) };
};
const navs = [517, 941, 1321, 9299911].map((seed) => new Navigation(land, plantings(land, seed)));
const points = [pose(2.05, -20), pose(2.05, -11.6), pose(-1.35, -11.6), pose(-1.35, -3.8)];

test("the island is connected by three real spans, never a straight line across water", () => {
  for (const nav of navs) {
    for (const path of [points, points.slice().reverse()]) {
      const from = path[0]!,
        to = path.at(-1)!;
      expect(crossing(nav, from, to)).toBeNull();
      for (const step of [1.75, 2.5, 4]) {
        const it = planRoute(nav, from, to, false, step);
        let r = it.next();
        while (!r.done) r = it.next();
        expect(r.value).toHaveLength(4);
        for (const [i, p] of r.value!.entries()) {
          expect(distance(p, path[i]!)).toBeLessThan(0.001);
          if (i) expect(crossing(nav, path[i - 1]!, p)).not.toBeNull();
        }
      }
    }
    let samples = 0;
    for (let i = -8; i <= 8; i++)
      for (let n = 0; n <= 100; n++) {
        const t = n / 100,
          off = i * 0.04;
        for (const p of [
          pose(2.05 + off, -20 + 8.4 * t),
          pose(2.05 - 3.4 * t, -11.6 + off),
          pose(-1.35 + off, -11.6 + 7.8 * t),
        ]) {
          expect(nav.support(p.x, p.z, p.y)).toBe(p.y);
          samples++;
        }
      }
    expect(samples).toBe(5151);
  }
});

function approach(j: Journey, target: Point) {
  for (let k = 0; k < 185; k++) {
    const dx = target.x - j.eye.x,
      dz = target.z - j.eye.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) break;
    j.look(Math.atan2(dx, -dz) - j.eye.yaw, 0);
    j.tick({ ...neutral(), forward: Math.min(1, d * 1.25) });
    expect(j.nav.support(j.eye.x, j.eye.z, j.feet)).toBe(j.feet);
  }
  expect(distance(j.eye, target)).toBeLessThan(0.04);
}
test("a walking player can round both elbows, save on every span and return to the bank", () => {
  for (const nav of navs) {
    const j = new Journey(nav);
    expect(j.moveTo(points[0]!)).toBe(true);
    j.stamps.add("gate");
    for (const path of [points, points.slice().reverse()]) {
      for (const [i, p] of path.entries()) {
        if (!i) continue;
        const start = path[i - 1]!;
        approach(j, { x: (start.x + p.x) / 2, z: (start.z + p.z) / 2 });
        const reload = new Journey(nav);
        expect(reload.restore(j.serialize())).toBe(true);
        expect([reload.eye.x, reload.feet, reload.eye.z]).toEqual([j.eye.x, j.feet, j.eye.z]);
        expect(reload.stamps.has("gate")).toBe(true);
        approach(j, p);
      }
      expect(j.feet).toBe(path.at(-1)!.y);
    }
  }
});

test("a sprint cannot pass either rail or choose open water as a landing", () => {
  for (const nav of navs) {
    for (const [x, z] of [
      [2.05, -14.15],
      [-1.35, -9.3],
    ] as const)
      for (const side of [1, -1]) {
        const j = new Journey(nav);
        expect(j.moveTo(pose(x, z), -islet.yaw + (side * Math.PI) / 2)).toBe(true);
        for (let k = 0; k < 70; k++) j.tick({ ...neutral(), run: true, forward: 1 });
        const p = toLocal(islet, j.eye);
        expect(side * (p.x - x)).toBeGreaterThan(0.08);
        expect(side * (p.x - x)).toBeLessThan(0.785);
        expect(Math.abs(p.z - z)).toBeLessThan(0.01);
        const rail = pose(x + side * 0.785, z);
        expect(nav.support(rail.x, rail.z, rail.y)).toBeNull();
      }
    for (const water of [pose(5, -10), pose(-4, -9), pose(0.3, -9)]) {
      expect(isletLevel(water.x, water.z)).toBeUndefined();
      expect(land.water(water.x, water.z)).toBe(true);
      expect(nav.support(water.x, water.z, 14, true)).toBeNull();
    }
  }
});
