import { expect, test } from "bun:test";
import { Land, decode } from "../../src/land";
import { roadNames } from "../../src/site-plan";
import { gardenGate } from "../../src/foothill-sites";
import { toLocal, local, wings } from "../../src/survey";
import { shoreline } from "../../src/shoreline";
import { Navigation } from "../../src/navigation";
import { plantings } from "../../src/plantings";
import { Journey, neutral } from "../../src/journey";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const navs = [517, 941, 1321, 9299911].map((seed) => new Navigation(land, plantings(land, seed)));

test("the water edges follow both branches at Nanqiao and avoid the window reflections at building 10", () => {
  const lines = shoreline(land);
  const starts = new Set(lines.map((e) => e.a));
  const ends = new Set(lines.map((e) => e.b));
  const cut = [
    ...lines.filter((e) => !starts.has(e.b)).map((e) => e.b),
    ...lines.filter((e) => !ends.has(e.a)).map((e) => e.a),
  ];
  expect(cut.filter((p) => p.x > 465 && p.z < -85 && p.z > -127)).toHaveLength(2);
  expect(cut.filter((p) => p.z > -62 && p.x > 320 && p.x < 360)).toHaveLength(2);
  expect(lines.some(({ a }) => a.x > -28 && a.x < 54 && a.z < -468)).toBe(false);
  for (const x of [331, 385, 415, 445]) {
    const transect = lines.filter(
      ({ a, b }) => Math.min(a.x, b.x) <= x && Math.max(a.x, b.x) > x && a.z < -85 && a.z > -132,
    );
    expect(transect.length, x.toString()).toBeGreaterThanOrEqual(2);
    expect(transect.some(({ a }) => a.nz > 0)).toBe(true);
    expect(transect.some(({ a }) => a.nz < 0)).toBe(true);
  }
});

test("road markers have solid bases and two clear walking directions", () => {
  expect(roadNames.map((p) => p.name)).toEqual(["嘉庚大道", "南侨路", "凌波路"]);
  for (const nav of navs)
    for (const p of roadNames) {
      expect(nav.support(p.x, p.z, 0)).toBeNull();
      expect(nav.cameraClear(p.x, 1.68, p.z)).toBe(false);
      for (const s of [-1, 1]) {
        const q = local(p, 0, s * 1.28);
        expect(nav.support(q.x, q.z, 0), p.name + " " + s).toBe(0);
      }
    }
});

// These are additional collision checks at the corrected physical walls.
// The old tracks, including obsolete historic contact points, remain in the
// independent 1,380-case assessment.
test("the corrected entrance walls stop a player, allow a retreat, and do not leave invisible colliders", () => {
  const canteen = wings.find((w) => w.id === "central-dining-1")!;
  const frontage = wings.find((w) => w.id === "fengting-6")!;
  for (const nav of navs) {
    for (const [x, z] of [
      [354.481, -263.103],
      [-921.409, 10.2],
    ] as const)
      expect(nav.support(x, z, 0)).toBe(0);
    for (const [name, wall] of [
      ["021", { ...local(canteen, 8.06, canteen.d / 2 + 0.25), yaw: canteen.yaw }],
      ["022", { ...local(frontage, 0, 6.69), yaw: frontage.yaw }],
      ["048", { ...local(gardenGate, 0, 0.31), yaw: gardenGate.yaw }],
    ] as const) {
      const j = new Journey(nav);
      expect(j.moveTo(local(wall, 0, 4), -wall.yaw), name).toBe(true);
      for (let k = 0; k < 118; k++) j.tick({ ...neutral(), forward: 1 });
      const stop = toLocal(wall, j.eye);
      expect(Math.abs(stop.x), name).toBeLessThan(0.1);
      expect(stop.z, name).toBeGreaterThan(0.25);
      expect(stop.z, name).toBeLessThan(0.55);
      expect(j.feet).toBe(0);
      const again = new Journey(nav);
      expect(again.restore(j.serialize())).toBe(true);
      for (let k = 0; k < 57; k++) again.tick({ ...neutral(), forward: -1 });
      expect(toLocal(wall, again.eye).z, name).toBeGreaterThan(2.4);
    }
  }
});
