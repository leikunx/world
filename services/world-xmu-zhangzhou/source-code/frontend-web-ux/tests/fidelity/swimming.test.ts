import { expect, test } from "bun:test";
import stand from "../../../../data/survey/swim-gallery.json";
import { Journey, neutral } from "../../src/journey";
import { Land, decode } from "../../src/land";
import { Navigation, roofLevel } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { pools } from "../../src/sports-sites";
import { distance, local, wings } from "../../src/survey";

const terrain = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const worlds = [517, 941, 1321, 9299911].map(
  (seed) => new Navigation(terrain, plantings(terrain, seed)),
);
const wing = wings.find((w) => w.id === "swimming-1")!;
const at = (u: number, v: number) => local(wing, u, v);

// F16. The new patrol follows the dry strip in the registered plan.
// This supplementary walk cannot stand in for the two frozen replays.
test("028 walk the full dry aisle in both directions and stop on each pool rim", () => {
  const z = (pools[0].z + pools[1].z) / 2;
  for (const nav of worlds) {
    for (const [x, z] of [
      [722, -16],
      [743, -17],
    ] as const) {
      expect(terrain.water(x, z)).toBe(true);
      expect(nav.support(x, z, 0)).toBeNull();
    }
    for (const side of [-1, 1]) {
      const j = new Journey(nav);
      const start = { x: 743 - 21 * side, z };
      expect(j.moveTo(start, (side * Math.PI) / 2)).toBe(true);
      expect(distance(j.eye, start)).toBeLessThan(0.001);
      const target = { x: 743 + 21 * side, z };
      for (const p of [target, start]) {
        for (let i = 0; i < 1000 && distance(p, j.eye) > 0.15; i++) {
          j.tick({ ...neutral(), forward: p === start ? -1 : 1 });
          expect(terrain.water(j.eye.x, j.eye.z)).toBe(false);
          expect(j.eye.z).toBeCloseTo(z, 3);
        }
        expect(distance(p, j.eye)).toBeLessThan(0.16);
      }
      const middle = { x: 743, z };
      expect(j.moveTo(middle, side > 0 ? Math.PI : 0)).toBe(true);
      for (let i = 0; i < 150; i++) {
        j.tick({ ...neutral(), forward: 1 });
        expect(terrain.water(j.eye.x, j.eye.z)).toBe(false);
      }
      expect((j.eye.z - z) * side).toBeGreaterThan(3.2);
      expect((j.eye.z - z) * side).toBeLessThan(5.3);
      for (let i = 0; i < 140 && distance(j.eye, middle) > 0.16; i++)
        j.tick({ ...neutral(), forward: -1 });
      expect(distance(j.eye, middle)).toBeLessThan(0.17);
    }
  }
});

test("028 spectator tiers support landings, high windows and canopies stop flight", () => {
  for (const nav of worlds) {
    for (let i = 0; i < stand.rows; i++) {
      const y = stand.base + stand.rise * i;
      const { x, z } = at(stand.center, stand.front - (i - 0.5) * stand.tread);
      expect(roofLevel(wing, x, z)).toBeCloseTo(y, 4);
      expect(nav.support(x, z, 0)).toBeNull();
      if (i > 0) expect(nav.support(x, z, 25, true)).toBeCloseTo(y, 4);
      expect(nav.cameraClear(x, y - 0.13, z)).toBe(false);
    }
    for (const [u, v] of [
      [stand.center, 7.39],
      [stand.annex, -7.39],
    ] as const) {
      const { x, z } = at(u, v);
      expect(nav.cameraClear(x, 3.5, z)).toBe(false);
      expect(nav.support(x, z, 0)).toBe(0);
      expect(nav.canFly(x, z, 2.5)).toBe(false);
      expect(nav.canFly(x, z, 4.1)).toBe(true);
    }
    for (const [u, v, y] of [
      [stand.center, 6.036, 5.1],
      [stand.center, -5.97, 8.32],
      [stand.split, 0.21, 6.1],
      [stand.center - 7.57, 6.42, 2.76],
    ] as const) {
      const { x, z } = at(u, v);
      expect(nav.cameraClear(x, y, z)).toBe(false);
    }
  }
});
test("028 revision 2 roof saves resume on the same gallery, never in the changing room", async () => {
  const nav = worlds[0]!;
  const j = new Journey(nav),
    check = new Journey(nav);
  for (const u of [stand.annex, stand.split, 0, stand.center, 31.5])
    for (const v of [-5.8, -3, 0, 2.4, 5.8]) {
      const p = at(u, v);
      const y =
        wing.h +
        0.27 +
        wing.rise *
          Math.min(
            1,
            (0.5 - Math.abs(v) / (wing.d + 1.8)) / 0.487,
            (0.5 - Math.abs(u) / (wing.w + 1.35)) / 0.17,
          );
      const prior = {
        v: 1,
        groundRevision: 2,
        mode: "walk",
        ...p,
        y,
        yaw: 0.64,
        pitch: 0.32,
        dusk: true,
        sound: true,
        trail: 1,
        stamps: ["gate"],
        best: 64.2,
      };
      expect(await j.restorePosition(JSON.stringify({ ...prior, groundRevision: 3 }))).toBe(false);
      expect(await j.restorePosition(JSON.stringify({ ...prior, y: y + 1 }))).toBe(false);
      expect(await j.restorePosition(JSON.stringify(prior))).toBe(true);
      expect(distance(j.eye, p)).toBeLessThanOrEqual(0.751);
      expect(j.feet).toBeCloseTo(roofLevel(wing, j.eye.x, j.eye.z), 4);
      expect(j.feet).toBeGreaterThanOrEqual(stand.base);
      expect(check.restore(j.serialize())).toBe(true);
      expect(check.best).toBe(64.2);
      expect(check.stamps.has("gate")).toBe(true);
      expect(check.trail).toBe(1);
    }
});
