import { test, expect } from "bun:test";
import { decode, Land, Surface } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { Journey, neutral } from "../../src/journey";
import { plantings } from "../../src/plantings";
import { bore, capLevel, tunnelPoint, ceiling, section, base } from "../../src/tunnel";
import { engine } from "./replay";
import { service, type XZ } from "./dataset";
import site from "../../../../data/survey/foothills.json";
import shape from "../../../../data/survey/tunnel.json";

const land = new Land(
  decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const seeds = [517, 941, 1321, 9299911];
const navigations = seeds.map((seed) => new Navigation(land, plantings(land, seed)));

function smoothPath(anchors: number[][]) {
  const points = [anchors[0]!];
  for (let i = 1; i < anchors.length - 1; i++) {
    const a = anchors[i - 1]!,
      b = anchors[i]!,
      c = anchors[i + 1]!;
    for (let k = 0; k < 15; k++) {
      const t = k / 14;
      points.push(b.map((v, j) => v + 0.5 * ((a[j]! - v) * (1 - t) ** 2 + (c[j]! - v) * t * t)));
    }
  }
  return [...points, anchors.at(-1)!];
}

test("18 streets and footpaths around the hill provide clear, hard, two-way access", () => {
  const roads = Object.entries(site.streets);
  expect(roads).toHaveLength(18);
  for (const [index, nav] of navigations.entries()) {
    for (const [name, road] of roads) {
      const points = smoothPath(road.anchors);
      const faults: string[] = [];
      const span = road.width >= 4 ? 1.5 : 0.85;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!,
          b = points[i]!,
          dx = b[0]! - a[0]!,
          dz = b[1]! - a[1]!,
          d = Math.hypot(dx, dz);
        for (let along = 0; along < d; along += 0.25)
          for (const right of [-span, 0, span]) {
            const x = a[0]! + (dx * along - dz * right) / d,
              z = a[1]! + (dz * along + dx * right) / d;
            const at = land.at(x, z),
              y = land.ground(x, z),
              support = nav.support(x, z, y);
            if (
              ![Surface.Asphalt, Surface.Plaza, Surface.Kerb].includes(at) ||
              (right === 0 && span === 1.5 && at !== Surface.Asphalt) ||
              y > 0.12 ||
              support === null ||
              Math.abs(support - y) > 0.04
            )
              faults.push([x.toFixed(1), z.toFixed(1), right, at, y, support].join("/"));
          }
      }
      expect(faults.slice(0, 4), name + " " + seeds[index]).toEqual([]);
    }
  }
}, 30000);

test("the reopened tunnel geometry matches the stated span and crown; the lower course remains clear", () => {
  expect(shape.length).toBe(150);
  expect(shape.clear).toBe(7);
  expect(shape.parts.deck0[0]![5]).toBe(150);
  let headroom = Infinity;
  for (const part of shape.parts.vault0) {
    const [x, y, , w, h, d, , rz] = part as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(d).toBe(150);
    // Intersect the inward face of the Blender arch with the centre plane.
    const dx = x - (h / 2) * Math.sin(rz),
      dy = y + (h / 2) * Math.cos(rz);
    if (Math.abs(dx) <= Math.abs((w / 2) * Math.cos(rz)))
      headroom = Math.min(headroom, dy - dx * Math.tan(rz));
  }
  expect(headroom - base).toBeCloseTo(7, 3);
  for (const nav of navigations) {
    for (let t = -74.8; t <= 74.8; t += 0.7) {
      for (const r of [-3.86, -2, 0, 2, 3.86]) {
        const { x, z } = tunnelPoint(t, r);
        const deck = nav.support(x, z, 0);
        expect(deck).toBe(Math.abs(r) > 3.3 ? 0.196 : base);
        expect(nav.cameraClear(x, 1.9, z)).toBe(true);
        expect(nav.cameraClear(x, ceiling(r) + 0.5, z)).toBe(false);
        expect(nav.canFly(x, z, ceiling(r) - 1)).toBe(false);
        expect(capLevel(t, r)).toBeGreaterThan(ceiling(r) + 1.4);
      }
    }
  }
});

test("a player can walk or cycle the full bore both ways, reload at midspan and stop against a side wall", () => {
  for (const nav of navigations)
    for (const sign of [-1, 1])
      for (const bike of [false, true]) {
        const start = tunnelPoint(-sign * 82);
        const j = new Journey(nav);
        expect(j.moveTo(start, -bore.yaw + (sign === 1 ? 0 : Math.PI))).toBe(true);
        if (bike) j.ride();
        let covered = 0,
          reloaded = false;
        for (let step = 0; step < 2700; step++) {
          const y = j.feet;
          j.tick({ ...neutral(), forward: 1 });
          const p = section(j.eye.x, j.eye.z);
          if (p) {
            expect(Math.abs(p.r)).toBeLessThan(0.07);
            expect(Math.abs(j.feet - y)).toBeLessThan(0.04);
            if (Math.abs(p.t) < 0.13 && !reloaded) {
              const saved = new Journey(nav);
              expect(saved.restore(j.serialize())).toBe(true);
              expect(saved.feet).toBe(base);
              expect(saved.mode).toBe(bike ? "bike" : "walk");
              reloaded = true;
            }
            covered++;
          } else if (covered > 0) break;
        }
        expect(covered).toBeGreaterThan(480);
        expect(reloaded).toBe(true);
        expect(Math.hypot(j.eye.x - start.x, j.eye.z - start.z)).toBeGreaterThan(157);
      }
  for (const side of [-1, 1]) {
    const j = new Journey(navigations[0]!);
    expect(j.moveTo(tunnelPoint(0), -bore.yaw + (side * Math.PI) / 2)).toBe(true);
    for (let step = 0; step < 155; step++) j.tick({ ...neutral(), forward: 1 });
    const p = section(j.eye.x, j.eye.z)!;
    expect(p.r * side).toBeGreaterThan(4);
    expect(p.r * side).toBeLessThan(4.3);
    expect(Math.abs(p.t)).toBeLessThan(0.15);
  }
}, 30000);

test("a flight below the vault cannot clip through to the hill, and a landing above it never picks the road", () => {
  const nav = new Navigation(land);
  const j = new Journey(nav);
  const { x, z } = tunnelPoint(23);
  expect(j.moveTo({ x, z })).toBe(true);
  j.fly();
  for (let tick = 0; tick < 200; tick++) j.tick({ ...neutral(), up: 1 });
  expect(j.feet).toBeLessThan(5.04);
  expect(j.feet).toBeGreaterThan(3);
  j.fly();
  for (let tick = 0; tick < 300; tick++) j.tick(neutral());
  expect(j.mode).toBe("walk");
  expect(j.feet).toBe(base);
  for (let t = -73; t <= 73; t += 0.85) {
    const { x, z } = tunnelPoint(t, 0.5);
    expect(nav.support(x, z, 90, true)).toBeCloseTo(capLevel(t, 0.5), 5);
    expect(nav.canFly(x, z, capLevel(t, 0.5) - 0.5)).toBe(false);
    expect(nav.cameraClear(x, capLevel(t, 0.5) + 1, z)).toBe(true);
  }
});

// Independent engineering regression only. It does not replace either
// of the original 088 outdoor tracks, which have different bend positions.
test("the curved approaches connect the living quarter and Ziqiang Avenue in one walk", async () => {
  const run = await engine(service);
  const path: XZ[] = [
    [-733, -162],
    [-742, -177],
    [-743, -201],
    [-742, -214],
    [-739, -222],
    [-732.38, -228.19],
    [-673, -274],
    [-613.62, -319.81],
    [-591, -337],
    [-578, -343],
    [-559, -344],
    [-540, -342],
    [-502, -329],
    [-472, -317],
    [-434, -311],
    [-418, -312],
  ];
  for (const seed of seeds) {
    const result = run(
      { 编号: "南光路接自强大道", 轨迹: path, 限时秒: 160, 到点容差米: 0.48, 走廊半宽米: 3 },
      seed,
    );
    expect(result.ok, result.reason + " " + result.segment).toBe(true);
    expect(result.distance).toBeGreaterThan(810);
    expect(result.range[1]!).toBeLessThan(0.2);
    expect(result.reverse).toBe(true);
  }
}, 30000);

import shell from "../../../../data/survey/qunxian.json";
import towerFloor from "../../../../data/survey/qunxian-level.json";
import {
  common,
  treeWells,
  gardenGate,
  gardenWall,
  towers,
  gatePosts,
  galleries,
} from "../../src/foothill-sites";
import { local } from "../../src/survey";
import { places } from "../../src/places";
import { portalLights } from "../../src/tunnel";

test("the three tower envelopes match the factored Blender prototype and exclude all ground contacts", () => {
  expect(towers).toHaveLength(3);
  expect(
    Object.values(shell.shell).flat().length +
      Object.values(towerFloor.level).flat().length * towerFloor.floors,
  ).toBe(2971);
  expect(towerFloor.pitch * towerFloor.floors).toBeCloseTo(49.28, 3);
  for (const nav of navigations)
    for (const t of towers) {
      expect(nav.support(t.x, t.z, 0)).toBeNull();
      for (const [u, v] of [
        [-8.88, 7.25],
        [-15.5, -7.3],
        [22.94, 1],
        [-22.94, -4.1],
        [8.88, 7.3],
        [15.5, -7.26],
      ] as const) {
        const p = local(t, (u * t.w) / 46, v);
        expect(nav.support(p.x, p.z, 0)).toBeNull();
        expect(nav.canFly(p.x, p.z, 44)).toBe(false);
        expect(nav.canFly(p.x, p.z, 56)).toBe(true);
      }
      for (const sign of [-1, 1]) {
        const p = local(t, sign * 11.26, 0);
        expect(nav.canFly(p.x, p.z, 51.63)).toBe(false);
      }
    }
});

test("the public gate, wall, lamps, columns and upper railings are solid; the street remains walkable", () => {
  for (const nav of navigations) {
    for (const post of [...portalLights, ...gatePosts, ...treeWells])
      expect(nav.support(post.x, post.z, 0)).toBeNull();
    for (const wall of gardenWall)
      for (let d = -wall.w / 2; d < wall.w / 2; d += 0.25) {
        const p = local(wall, d, 0);
        expect(nav.support(p.x, p.z, 0)).toBeNull();
        expect(nav.cameraClear(p.x, 1.53, p.z)).toBe(false);
      }
    for (const p of galleries)
      for (const h of [3.86, 7.66, 11.51]) expect(nav.canFly(p.x, p.z, h - 0.12)).toBe(false);
    const j = new Journey(nav);
    expect(j.moveTo(local(gardenGate, 0, 6), -gardenGate.yaw)).toBe(true);
    for (let step = 0; step < 132; step++) j.tick({ ...neutral(), forward: 1 });
    const distance = () => Math.hypot(j.eye.x - gardenGate.x, j.eye.z - gardenGate.z);
    expect(distance()).toBeLessThan(0.82);
    expect(distance()).toBeGreaterThan(0.64);
    for (let step = 0; step < 61; step++) j.tick({ ...neutral(), forward: -1 });
    expect(distance()).toBeGreaterThan(2);
  }
});

test("two clear bays cross the gazebo on the timber dais, with the seats and posts excluded", () => {
  for (const nav of navigations)
    for (const sign of [-1, 1]) {
      const j = new Journey(nav);
      expect(j.moveTo(local(common, -sign * 6.1, 0), (sign * Math.PI) / 2)).toBe(true);
      let passed = 0;
      for (let n = 0; n < 270; n++) {
        j.tick({ ...neutral(), forward: 1 });
        const d = (j.eye.x - common.x) * sign;
        if (Math.abs(d) < 4.9) {
          expect(j.feet).toBeCloseTo(0.168, 3);
          passed++;
        }
        if (d > 5.6) break;
      }
      expect(passed).toBeGreaterThan(65);
      expect(j.feet).toBe(0);
      expect((j.eye.x - common.x) * sign).toBeGreaterThan(5.6);
      for (const p of [-2.57, 2.57]) expect(nav.support(common.x, common.z + p, 0)).toBeNull();
    }
});

test("a prior hill save stays above the tunnel; regraded ground, former roof and new tower resume once nearby", async () => {
  const before = {
    v: 1,
    x: -673,
    y: 24.582323710123674,
    z: -274,
    yaw: 0.64,
    pitch: 0.32,
    dusk: true,
    sound: true,
    best: 64.2,
    mode: "walk",
    stamps: [places[0]!.id],
    trail: 1,
  };
  for (const nav of navigations) {
    for (const [x, y, z] of [
      [before.x, before.y, before.z],
      [-944.5, 0, -217.5],
      [-937, 2.6934524774551263, -274],
      [-920, 0, -12],
      [-920, 11.64, 4],
      [-586, 16.740000406900965, -343],
      [256, 0, -421],
      [270, 0, -530],
      [182, 30.60156440734864, -652],
      [274, 35.13794072469072, -665],
      [347.89, 17.63, -272.89],
      [403.4, 13.37, -294.9],
    ] as const) {
      const j = new Journey(nav);
      const record = JSON.stringify({ ...before, x, y, z });
      expect(j.restore(record)).toBe(false);
      expect(await j.restorePosition(record)).toBe(true);
      expect(Math.hypot(j.eye.x - x, j.eye.z - z)).toBeLessThanOrEqual(15.001);
      expect(nav.support(j.eye.x, j.eye.z, j.feet)).toBe(j.feet);
      if (x === before.x) {
        expect(j.feet).toBeCloseTo(capLevel(0, 0), 5);
        expect(j.altitude).toBe(0);
      }
      expect(j.trail).toBe(1);
      expect(j.stamps.has(places[0]!.id)).toBe(true);
      expect(j.dusk && j.sound).toBe(true);
      expect(j.best).toBe(64.2);
      const reload = new Journey(nav);
      expect(reload.restore(j.serialize())).toBe(true);
      expect(reload.feet).toBe(j.feet);
      expect(reload.eye.x).toBe(j.eye.x);
      expect(reload.eye.z).toBe(j.eye.z);
    }
    for (const attrs of [
      { groundRevision: 2 },
      { y: 19 },
      { y: 80 },
      { x: 0, z: 88, y: 0 },
      { y: null },
      { mode: "fly" },
      { x: -937, z: -37, y: 4 },
    ]) {
      const j = new Journey(nav);
      const old = j.serialize();
      expect(await j.restorePosition(JSON.stringify({ ...before, ...attrs }))).toBe(false);
      expect(j.serialize()).toBe(old);
    }
  }
});
