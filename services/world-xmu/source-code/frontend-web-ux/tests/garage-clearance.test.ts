import { expect, test } from "bun:test";
import { carEditions } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { cars } from "../src/pages/home/cars";

test("a wall, unlike the distance alone, prevents a remote boarding or swap", () => {
  const g = new Game();
  expect(g.canEnter).toBe(true);
  g.obstacles.push({
    x: (g.car.x + g.player.x) / 2,
    z: (g.car.z + g.player.z) / 2,
    w: 3,
    d: 0.15,
    height: 2,
  });
  expect(g.canEnter).toBe(false);
  g.interact();
  expect(g.driving).toBe(false);
});

test("all new body lengths stop at a wall and reverse away, including after a tail-first approach", () => {
  for (const id of carEditions) {
    for (const direction of [-1, 1]) {
      const g = new Game();
      g.carModel = id;
      g.car.yaw = 0;
      g.interact();
      const z = g.car.z - direction * 10;
      g.obstacles.push({ x: g.car.x, z, w: 18, d: 0.18, height: 3 });
      for (let i = 0; i < 270; i++) g.tick(1 / 60, 0, direction, false, false);
      expect(g.speed).toBe(0);
      const gap = Math.abs(g.car.z - z) - 0.09 - cars[id].length * 0.5;
      expect(gap).toBeGreaterThanOrEqual(0.018);
      expect(gap).toBeLessThan(0.37);
      const at = g.car.z;
      for (let i = 0; i < 60; i++) g.tick(1 / 60, 0.4, -direction, false, false);
      expect((g.car.z - at) * direction).toBeGreaterThan(0.5);
    }
  }
});

test("boxed in drivers stay at the wheel until one exit is genuinely clear", () => {
  for (const id of ["sunbay", "meridian", "zenit", "gt3", "electric"] as const) {
    const g = new Game();
    g.carModel = id;
    g.car.yaw = 0;
    g.interact();
    const { x, z } = g.car;
    let left = false;
    g.busAt = (u, v, r) =>
      Math.abs(v - z) > 2.6 || (Math.abs(u - x) > 1.53 && (!left || u > x) && r < 0.7);
    expect(g.interact()).toBe("请换个位置停车");
    expect(g.driving).toBe(true);
    left = true;
    expect(g.interact()).toBe("");
    expect(g.player.x).toBeLessThan(x);
    expect(g.driving).toBe(false);
  }
});

test("a thin divider between the door and landing cannot be crossed on exit", () => {
  for (const id of ["sunbay", "meridian", "zenit", "gt3", "electric"] as const) {
    for (const blocked of [-1, 1]) {
      const g = new Game();
      g.carModel = id;
      g.car.yaw = 0;
      g.interact();
      const { x, z } = g.car;
      // The pavement past a fence is empty but cannot be reached from
      // this side of the car. Exiting must also leave a way to board again.
      g.obstacles.push({ x: x + blocked * 1.345, z, w: 0.08, d: 8, height: 2 });
      expect(g.interact()).toBe("");
      expect((g.player.x - x) * blocked).toBeLessThan(-1);
      expect(g.canEnter).toBe(true);
      g.interact();
      g.obstacles.push({ x: x - blocked * 1.345, z, w: 0.08, d: 8, height: 2 });
      g.busAt = (_u, v) => Math.abs(v - z) > 2.76;
      expect(g.interact()).toBe("请换个位置停车");
      expect(g.driving).toBe(true);
    }
  }
});

test("a rebuilt wall touching only a long edition's nose or boot recovers the car and keeps progress", () => {
  for (const carModel of ["meridian", "cedar", "arcadia"] as const) {
    for (const driving of [true, false])
      for (const side of [-1, 1]) {
        const g = new Game();
        const car = { ...g.car, yaw: 0 };
        const player = { x: car.x + 6, z: car.z, yaw: 0 };
        const saved = { ...g.snapshot(), carModel, car, player, driving, visited: [0, 2] };
        const z = car.z + side * (cars[carModel].length / 2 - 0.04);
        g.obstacles.push({ x: car.x, z, w: 10, d: 0.08, height: 3, newFootprint: true });
        g.restore(saved);
        expect(g.carModel).toBe(carModel);
        expect(g.driving).toBe(driving);
        expect(g.snapshot().visited).toEqual([0, 2]);
        expect(Math.abs(g.car.z - z)).toBeGreaterThan(cars[carModel].length / 2 + 0.04);
        expect(Math.hypot(g.car.x - car.x, g.car.z - car.z)).toBeLessThan(2);
        if (!driving) expect(g.player).toEqual(player);
      }
  }
});
