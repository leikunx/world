import { expect, test } from "bun:test";
import { distance, type Point } from "../src/pages/home/game";
import { sportsPoint } from "../src/pages/home/sports-coordinates";
import { campusGame } from "./campus-fixture";

function at(u: number, v: number) {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
}
const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);

// Dataset 321. Approach each stop from rest on the preceding straight.
// Offset the start as well as the lane to vary the last step before release.
const approaches = [
  ["drain", at(-18, 289.46609), at(-8.14, 290.06755)],
  ["alongside drain", at(-18.02, 290.36487), at(-8.14, 290.96755)],
  ["apartment", at(-46.12, 287.74128), at(-66, 283.07)],
] as const;

test("a half-stick uphill walk keeps a short trailing step at 30 Hz", () => {
  const g = campusGame(false);
  const start = at(-28, 288.86);
  expect(g.walkTo(start, heading(start, at(-41, 288.06)))).toBe(true);
  for (let i = 0; i < 30; i++) g.tick(1 / 30, 0, 0.5, false, false);
  const speed = g.speed;
  g.tick(1 / 30, 0, 0, false, false);
  expect(g.speed).toBeGreaterThan(0);
  expect(g.speed).toBeLessThan(speed);
});

for (const high of [false, true]) {
  test("a released walk slows to rest by the drain and the apartment, high=" + high, () => {
    const g = campusGame(high);
    for (const hz of [30, 60, 90, 120]) {
      for (const [name, start, goal] of approaches) {
        g.reset();
        expect(g.walkTo(start, heading(start, goal))).toBe(true);
        expect(distance(start, g.player)).toBeLessThan(0.001);
        const initial = g.relocations;
        let frames = 0;
        while (distance(g.player, goal) > 0.045) {
          if (++frames > hz * 60) throw Error("Blocked at " + name);
          const turn = heading(g.player, goal) - g.view;
          const amount = Math.min(1, 4 * distance(g.player, goal));
          g.tick(1 / hz, amount * Math.sin(turn), amount * Math.cos(turn), false, false);
        }
        const arrival = { ...g.player };
        expect(distance(arrival, goal)).toBeLessThanOrEqual(0.045);
        for (let i = 0; i < Math.ceil(0.8 * hz); i++) {
          const speed = g.speed;
          g.tick(1 / hz, 0, 0, false, false);
          if (!i) expect(g.speed).toBeGreaterThan(0);
          expect(g.speed).toBeLessThanOrEqual(speed);
        }
        expect(g.relocations).toBe(initial);
        expect(g.walkingOnGround).toBe(true);
        expect(g.speed).toBe(0);
        expect(distance(g.player, arrival)).toBeGreaterThan(0);
        expect(distance(g.player, goal), name + " at " + hz + " Hz").toBeLessThanOrEqual(0.12);
      }
    }
  });
}
