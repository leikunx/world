import { expect, test } from "bun:test";
import { Journey, neutral } from "../../src/journey";
import { Land, decode, Surface } from "../../src/land";
import { Navigation, roofLevel } from "../../src/navigation";
import { treeWells, poleLights, plazaBands, court } from "../../src/north-quarter";
import { bicycles } from "../../src/site-plan";
import { local, wings, distance } from "../../src/survey";
import { plantings } from "../../src/plantings";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const worlds = [517, 941, 1321, 9299911].map((seed) => {
  const flora = plantings(land, seed);
  return { flora, nav: new Navigation(land, flora) };
});
const shop = wings.find((w) => w.id === "north-store-1")!;
test("035 the arch canopy leaves the frontage clear below and the ridge follows the reopened roof", () => {
  const nav = worlds[0]!.nav;
  for (let u = -10; u <= 10; u += 0.25) {
    const p = local(shop, u, 12.43);
    expect(nav.support(p.x, p.z, 0)).toBe(0);
    expect(nav.cameraClear(p.x, 4.4, p.z)).toBe(false);
    const wall = local(shop, u, 10.5);
    expect(nav.support(wall.x, wall.z, 0)).toBeNull();
    const ridge = local(shop, u, 0);
    expect(roofLevel(shop, ridge.x, ridge.z)).toBeCloseTo(16.18, 4);
    for (const side of [-1, 1]) {
      let top = 16.18;
      for (let i = 2; i <= 9; i++) {
        const q = local(shop, u, i * side);
        const h = roofLevel(shop, q.x, q.z);
        expect(h).toBeLessThan(top);
        expect(nav.support(q.x, q.z, h)).toBeCloseTo(h, 4);
        top = h;
      }
    }
  }
});
test("083 stone rings stay flush, six planters and four lamp bases are physical, and parked cycles leave the road clear", () => {
  expect(plazaBands).toHaveLength(6);
  expect(treeWells).toHaveLength(6);
  expect(poleLights).toHaveLength(4);
  const parked = bicycles.filter((p) => p.x > 813 && p.x < 821 && p.z > -149 && p.z < -102);
  expect(parked.length).toBeGreaterThan(8);
  for (const b of parked) {
    for (const u of [-0.81, 0, 0.81]) {
      const p = local(b, u, 0);
      expect(land.at(p.x, p.z)).not.toBe(Surface.Asphalt);
    }
  }
  for (const { nav, flora } of worlds) {
    for (const well of treeWells) {
      const tree = flora.find(
        (p) => distance(p, well) < 0.05 && p.species === (well.banyan ? "banyan" : "palm"),
      );
      expect(tree?.y).toBeCloseTo(0.341, 2);
      for (let i = 0; i < 36; i++) {
        const t = (i * Math.PI) / 18;
        expect(
          nav.support(
            well.x + 0.99 * well.r * Math.cos(t),
            well.z + 0.99 * well.r * Math.sin(t),
            0,
          ),
        ).toBeNull();
      }
    }
    for (const p of poleLights) expect(nav.support(p.x, p.z, 0)).toBeNull();
    for (const [start, end] of [
      [
        { x: 822, z: -135 },
        { x: 865, z: -135 },
      ],
      [
        { x: 842, z: -145 },
        { x: 842, z: -108 },
      ],
      [
        { x: 871.5, z: -139.5 },
        { x: 871.5, z: -109.5 },
      ],
      [
        { x: court.x - 26, z: court.z },
        { x: court.x + 26, z: court.z },
      ],
    ] as const) {
      const j = new Journey(nav);
      expect(j.moveTo(start)).toBe(true);
      for (const p of [end, start]) {
        let ticks = 0;
        while (distance(j.eye, p) > 0.17 && ++ticks < 800) {
          j.look(Math.atan2(p.x - j.eye.x, j.eye.z - p.z) - j.eye.yaw, 0);
          j.tick({ ...neutral(), forward: 1 });
          expect(j.feet).toBe(0);
          expect(land.water(j.eye.x, j.eye.z)).toBe(false);
        }
        expect(distance(j.eye, p)).toBeLessThanOrEqual(0.17);
      }
    }
  }
});
test("old save on the plaza is moved once and a roof save stays on its roof", async () => {
  const nav = worlds[0]!.nav;
  for (const [x, y, z] of [
    [814.98, 0, -106.87],
    [877.14, 13.214751781620436, -148.03],
  ] as const) {
    const old = {
      v: 1,
      groundRevision: 2,
      x,
      y,
      z,
      yaw: 0.64,
      pitch: 0.32,
      mode: "walk",
      dusk: true,
      sound: true,
      best: 64.2,
      stamps: ["gate"],
      trail: 1,
    };
    const j = new Journey(nav);
    expect(j.restore(JSON.stringify(old))).toBe(false);
    expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
    expect(distance(j.eye, old)).toBeLessThanOrEqual(y === 0 ? 3.001 : 0.001);
    expect(j.feet === 0).toBe(y === 0);
    expect(JSON.parse(j.serialize())).toMatchObject({
      groundRevision: 3,
      best: 64.2,
      sound: true,
      dusk: true,
      stamps: ["gate"],
      trail: 1,
    });
    expect(new Journey(nav).restore(j.serialize())).toBe(true);
  }
});

test("034 the return wall follows both setbacks and leaves the lane between the buildings open", async () => {
  const w = wings.find((p) => p.id === "north-dining-1")!;
  for (const { nav } of worlds) {
    for (const [a, b, face] of [
      [-1.6, 18, 18.62],
      [19, 25, 14.47],
    ] as const) {
      for (let u = a; u <= b; u += 0.19) {
        const closed = local(w, u, -face + 0.01),
          open = local(w, u, -face - 1.27);
        expect(nav.support(closed.x, closed.z)).toBeNull();
        expect(nav.cameraClear(closed.x, 7.85, closed.z)).toBe(false);
        expect(nav.support(open.x, open.z)).toBe(0);
      }
    }
    for (const offset of [0, 6, 11, 14]) {
      const near = local(w, offset, -24);
      const j = new Journey(nav);
      expect(j.moveTo(near)).toBe(true);
      const aim = local(w, offset, -16);
      j.look(Math.atan2(aim.x - j.eye.x, j.eye.z - aim.z) - j.eye.yaw, 0);
      for (let i = 0; i < 125; i++) j.tick({ ...neutral(), forward: 1 });
      expect(distance(j.eye, near)).toBeGreaterThan(4);
      expect(distance(j.eye, near)).toBeLessThan(5.5);
      for (let i = 0; i < 45; i++) j.tick({ ...neutral(), forward: -1 });
      expect(distance(j.eye, aim)).toBeGreaterThan(5.6);
    }
    const old = {
      v: 1,
      groundRevision: 2,
      x: 863.46,
      y: 0,
      z: -166.59,
      yaw: 0.64,
      pitch: 0.32,
      mode: "walk",
      dusk: true,
      sound: true,
      best: 64.2,
      stamps: ["gate"],
      trail: 1,
    };
    const j = new Journey(nav);
    expect(await j.restorePosition(JSON.stringify(old))).toBe(true);
    expect(j.feet).toBe(0);
    expect(new Journey(nav).restore(j.serialize())).toBe(true);
  }
});
