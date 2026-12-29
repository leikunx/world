import { expect, test } from "bun:test";
import { carEditions } from "../../backend-service/save";
import { dananFrame } from "../src/pages/home/danan-planting";
import { distance, type Point } from "../src/pages/home/game";
import { walkingSurvey, walkClear } from "../src/pages/home/walking-route";
import { campusGame } from "./campus-fixture";

const [x, z, yaw] = dananFrame;
const c = Math.cos(yaw),
  s = Math.sin(yaw);
const at = (u: number, v: number) => ({ x: x + u * c + v * s, z: z - u * s + v * c });
const angle = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);
const dt = 1 / 60;
const seats = [-7.81, 7.81].flatMap((u) => [-35, -11, 14.8].map((v) => ({ u, v })));

for (const high of [false, true]) {
  test("Danan bench planks and feet block walkers without closing the ends, high=" + high, () => {
    const g = campusGame(high);
    const plan = walkingSurvey(g);
    for (const { u, v } of seats) {
      const p = at(u, v);
      expect(g.solid(p.x, p.z, 0.34)).toBe(true);
      expect(g.solid(p.x, p.z, 0.01, 0.94)).toBe(false);
      for (const offset of [-0.96, 0, 0.96]) {
        expect(walkClear(plan, at(u - 1.4, v + offset), at(u + 1.4, v + offset))).toBe(false);
      }
      for (const end of [-2, 2]) {
        const q = at(u, v + end);
        expect(g.solid(q.x, q.z, 0.34)).toBe(false);
      }
      const lamp = at(Math.sign(u) * 6, v + 2);
      expect(g.solid(lamp.x, lamp.z, 0.34)).toBe(true);
      for (const bike of [false, true]) {
        const start = at(u - 2.06, v);
        expect(g.walkTo(start, angle(start, p))).toBe(true);
        if (bike) g.toggleBike();
        expect(g.biking).toBe(bike);
        const initial = g.relocations;
        for (let i = 0; i < 75; i++) g.tick(dt, 0, bike ? 0.26 : 1, false, false);
        const gap = distance(g.player, p);
        expect(gap).toBeGreaterThanOrEqual(0.285 + 0.34);
        expect(gap).toBeLessThan(bike ? 1.65 : 0.85);
        for (let i = 0; i < 45; i++) g.tick(dt, 0, -1, false, false);
        expect(distance(g.player, p)).toBeGreaterThan(gap + 0.4);
        expect(g.relocations).toBe(initial);
        if (bike) g.toggleBike();
      }
    }
  });
}

test("all car bodies stop nose and tail first at the gate bench and can leave", () => {
  const g = campusGame(true);
  const seed = g.snapshot();
  const target = at(7.81, 14.8);
  const start = at(7.81 - 5.25, 14.8);
  for (const carModel of ["gt3", "electric", ...carEditions] as const) {
    for (const dir of [-1, 1]) {
      const yaw = dir === 1 ? angle(start, target) : angle(target, start);
      const car = { ...start, yaw };
      g.restore({ ...seed, car, carModel, driving: true, view: yaw });
      expect(g.driving).toBe(true);
      expect(distance(g.car, start)).toBeLessThan(0.001);
      const initial = g.relocations;
      for (let i = 0; i < 180; i++) g.tick(dt, 0, dir, false, false);
      const gap = distance(g.car, target);
      expect(g.speed).toBe(0);
      expect(gap).toBeGreaterThan(2.3);
      expect(gap).toBeLessThan(3);
      for (let i = 0; i < 55; i++) g.tick(dt, 0, -dir, false, false);
      expect(distance(g.car, target)).toBeGreaterThan(gap + 0.5);
      expect(g.relocations).toBe(initial);
    }
  }
});

test("an old save intersecting a bench keeps progress and finds a nearby usable position once", () => {
  const g = campusGame(false);
  const seed = { ...g.snapshot(), visited: [1, 3, 7] };
  for (const { u, v } of seats) {
    const p = at(u, v);
    const point = { ...p, yaw: angle(p, at(u + 1, v)) };
    g.restore({ ...seed, player: point });
    expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
    expect(distance(g.player, point)).toBeLessThan(1.6);
    expect(g.snapshot().visited).toEqual(seed.visited);
    for (const carModel of ["gt3", "electric", "meridian", "sunbay"] as const) {
      g.restore({ ...seed, car: point, carModel, driving: true, view: point.yaw });
      expect(g.driving).toBe(true);
      expect(g.carModel).toBe(carModel);
      expect(distance(g.car, point)).toBeGreaterThan(1);
      expect(distance(g.car, point)).toBeLessThan(4);
      expect(g.snapshot().visited).toEqual(seed.visited);
      const saved = g.snapshot();
      g.restore(saved);
      expect(g.car).toEqual(saved.car);
      g.interact();
      expect(g.driving).toBe(false);
      expect(g.canEnter).toBe(true);
      g.interact();
      expect(g.driving).toBe(true);
    }
  }
});

test("old bumpers and angled corners stay outside the boards, including on a model change", () => {
  const g = campusGame(true);
  const seed = g.snapshot();
  for (const carModel of ["gt3", "electric"] as const) {
    // Witnesses from the front, the projecting leg and a diagonal approach.
    // The wheelbase discs miss these contacts with the actual paint.
    for (const [side, degrees, offset, gap] of [
      [-1, 0, 0, 2.52128],
      [1, 0, -0.94, 2.53494],
      [1, -18, 0, 2.63822],
      [1, 18, 0, 2.63822],
    ] as const) {
      const u = side * 7.81,
        v = 14.8 + offset;
      const a = (degrees * Math.PI) / 180;
      const pose = (d: number) => at(u - side * d * Math.cos(a), v - d * Math.sin(a));
      for (const dir of [-1, 1]) {
        const point = pose(gap);
        const yaw = angle(point, pose(gap - dir));
        const car = { ...point, yaw };
        g.restore(seed);
        g.car = car;
        expect(g.canPark(carModel)).toBe(false);
        g.car = { ...pose(gap + 0.82), yaw };
        expect(g.canPark(carModel)).toBe(true);
        g.restore({ ...seed, carModel, driving: true, car, view: yaw });
        expect(g.driving).toBe(true);
        expect(distance(g.car, point)).toBeGreaterThan(0.05);
        expect(distance(g.car, point)).toBeLessThan(2);
        const fixed = g.snapshot();
        g.restore(fixed);
        expect(g.car).toEqual(fixed.car);
      }
    }
  }
});
