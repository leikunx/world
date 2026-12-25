import { expect, test } from "bun:test";
import { Journey, neutral } from "../../src/journey";
import { Land, decode, Surface } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { pitches, stands } from "../../src/sports-sites";
import { distance, local, toLocal, type Point } from "../../src/survey";
import { refectory } from "../../src/south-refectory";
import porch from "../../../../data/survey/south-refectory.json";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const worlds = [517, 941, 1321, 9299911].map((seed) => new Navigation(land, plantings(land, seed)));
const south = pitches[1]!;
// EW49. Geometry regression independent of the original 026 and 045
// actions. The first running line sits 30 cm outside the inside kerb.
test("both tracks have the documented lap distance and clear sprint lanes", () => {
  for (const [field, metres, lanes] of [
    [pitches[0]!, 400, 8],
    [south, 300, 6],
  ] as const) {
    expect(field.lanes).toBe(lanes);
    expect(4 * field.cap + 2 * Math.PI * (field.radius + 0.3)).toBeCloseTo(metres, 6);
    for (const nav of worlds)
      for (let lane = 0; lane < lanes; lane++)
        for (let t = -field.cap - 26.9; t <= field.cap; t += 0.25) {
          const { x, z } = local(field, t, field.radius + (lane + 0.5) * 1.22);
          expect(land.at(x, z)).toBe(Surface.Track);
          expect(nav.support(x, z, 0)).toBe(0);
        }
  }
});
function lap(field: (typeof pitches)[number], lane: number) {
  const r = field.radius + (lane + 0.5) * 1.22;
  const points: Point[] = [];
  for (const s of [1, -1]) {
    points.push(local(field, -s * field.cap, s * r));
    for (let i = 0; i < 72; i++) {
      const a = (Math.PI * i) / 72;
      points.push(local(field, s * (field.cap + r * Math.sin(a)), s * r * Math.cos(a)));
    }
  }
  points.push(points[0]!);
  return points;
}

test("runners complete each loop in both directions without leaving their lane", () => {
  for (const [field, metres, budget] of [
    [pitches[0]!, 400, 4500],
    [south, 300, 3300],
  ] as const)
    for (const nav of worlds)
      for (let lane = 0; lane < field.lanes; lane++) {
        const j = new Journey(nav),
          points = lap(field, lane);
        expect(j.moveTo(points[0]!)).toBe(true);
        for (const route of [points, points.slice().reverse()]) {
          let length = 0,
            ticks = 0,
            drift = 0;
          for (const goal of route.slice(1)) {
            while (distance(goal, j.eye) > 0.18 && ++ticks < budget) {
              const prev = { x: j.eye.x, z: j.eye.z };
              j.look(Math.atan2(goal.x - j.eye.x, j.eye.z - goal.z) - j.eye.yaw, 0);
              j.tick({ ...neutral(), forward: 1, run: true });
              const q = toLocal(field, j.eye);
              const radius = Math.hypot(Math.max(0, Math.abs(q.x) - field.cap), q.z);
              drift = Math.max(drift, Math.abs(radius - field.radius - (lane + 0.5) * 1.22));
              length += distance(prev, j.eye);
              if (land.at(j.eye.x, j.eye.z) !== Surface.Track || j.feet !== 0)
                throw Error("lane " + (lane + 1) + " at " + JSON.stringify(q));
            }
          }
          expect(ticks).toBeLessThan(budget);
          expect(drift).toBeLessThan(0.3);
          expect(
            Math.abs(length - metres - 2 * Math.PI * ((lane + 0.5) * 1.22 - 0.3)),
          ).toBeLessThan(0.6);
          expect(distance(j.eye, points[0]!)).toBeLessThan(0.18);
        }
      }
});

test("all four spectator steps remain free of trees, lighting poles and guard rails", () => {
  for (const nav of worlds)
    for (let row = 0; row < 4; row++) {
      for (let i = -344; i <= 344; i++) {
        const p = local(stands[1]!, i / 10, -0.82 * row);
        const level = (row + 1) * 0.34;
        expect(nav.support(p.x, p.z, level)).toBeCloseTo(level, 6);
        expect(land.elevation(p.x, p.z)).toBeCloseTo(level, 6);
      }
    }
});

// J22-03. Walk both flights below the portico, and retreat at the doors.
test("the south dining terrace is accessible on either side of the central planter", () => {
  for (const nav of worlds)
    for (const u of [-8.3, -1.3, 4.4]) {
      const j = new Journey(nav);
      const a = local(refectory, u, porch.front + 3);
      expect(j.moveTo(a, refectory.yaw)).toBe(true);
      const heights = new Set<number>();
      for (let i = 0; i < 240; i++) {
        j.tick({ ...neutral(), forward: 1 });
        heights.add(j.feet);
      }
      expect(heights.size, String(u)).toBe(porch.steps + 1);
      expect(j.feet).toBeCloseTo(porch.steps * porch.rise, 5);
      expect(toLocal(refectory, j.eye).z).toBeGreaterThan(17);
      expect(toLocal(refectory, j.eye).z).toBeLessThan(23.6);
      const stop = { ...j.eye };
      for (let i = 0; i < 30; i++) j.tick({ ...neutral(), forward: 1 });
      expect(distance(stop, j.eye)).toBeLessThan(0.06);
      for (let i = 0; i < 240 && toLocal(refectory, j.eye).z < porch.front + 2.93; i++)
        j.tick({ ...neutral(), forward: -1 });
      expect(distance(j.eye, a)).toBeLessThan(0.21);
      expect(j.feet).toBe(0);
    }
});
