import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { road, terrainHeight } from "../src/pages/home/relief";
import { underLingyun } from "../src/pages/home/geography";
import { lingyunStations, lingyunTunnel } from "../src/pages/home/lingyun-bore";
import { roofMap } from "../src/pages/home/blender-buildings";
import { traceSteps } from "../src/pages/home/walking-exit";
import { coachPose } from "../src/pages/home/transit-fleet";
import { network } from "../src/pages/home/transit-path";

const rows = lingyunStations();
const first = rows[0]!,
  last = rows.at(-1)!;
type Row = (typeof rows)[number];
const xy = (r: Row, u: number) => ({ x: r.x + r.nx * u, z: r.z + r.nz * u });
function build() {
  const scene = new T.Scene(),
    game = new Game();
  const campus = new Campus(scene, game, true);
  campus.place(4, -18, 0.39);
  campus.seed = 60;
  campus.lot = "芙蓉隧道";
  campus.base = 18;
  lingyunTunnel(campus);
  expect([campus.ox, campus.oz, campus.axis, campus.seed, campus.lot, campus.base]).toEqual([
    4,
    -18,
    0.39,
    60,
    "芙蓉隧道",
    18,
  ]);
  const lining = scene.getObjectByName("凌云隧道衬砌") as T.Mesh;
  const cover = scene.getObjectByName("凌云隧道覆土") as T.Mesh;
  return { scene, game, lining, cover };
}

test("Lingyun has a continuous half-round vault with real sight lines in both directions", () => {
  const { lining, cover } = build();
  expect(road(152575077).at(-1)).toEqual(road(152575078)[0]);
  expect(road(127162282)[0]).toEqual(road(152575078).at(-1));
  expect(last.s).toBeCloseTo(109.81, 1);
  for (const [x, z] of road(152575078))
    expect(rows.some((r) => Math.hypot(x - r.x, z - r.z) < 0.00001)).toBe(true);
  const at = (s: Row, u: number, h: number) => {
    const { x, z } = xy(s, u);
    return new T.Vector3(x, terrainHeight(x, z) + h, z);
  };
  const ray = new T.Raycaster();
  for (const r of rows.slice(1, -1)) {
    for (const u of [-3.53, 0, 3.53]) {
      ray.set(at(r, u, 0.46), new T.Vector3(0, 1, 0));
      const ceiling = ray.intersectObject(lining, false)[0]!;
      expect(ceiling.distance + 0.46).toBeCloseTo(0.56 + Math.sqrt(4.16 ** 2 - u * u), 1);
      expect(ray.intersectObject(cover, false)[0]!.distance).toBeGreaterThan(
        ceiling.distance + 0.3,
      );
    }
  }
  for (const [start, end] of [
    [first, last],
    [last, first],
  ] as const) {
    const eye = at(start, 1.73, 1.66),
      exit = at(end, 1.73, 1.85);
    ray.set(eye, exit.clone().sub(eye).normalize());
    ray.far = eye.distanceTo(exit);
    expect(ray.intersectObjects([lining, cover], false)).toHaveLength(0);
  }
});

test("both raised pavements are continuous, with a clear lane and solid sides", () => {
  const { game } = build();
  for (const u of [-4.02, -3.49, -2.97, -2.72, 0, 2.72, 2.97, 3.49, 4.02]) {
    for (let i = 1; i < rows.length; i++) {
      const a = xy(rows[i - 1]!, u),
        b = xy(rows[i]!, u);
      if (Math.abs(u) < 4) {
        expect(traceSteps(game, a, b)).not.toBeNull();
        expect(traceSteps(game, b, a)).not.toBeNull();
      }
      for (let j = 0; j <= 20; j++) {
        const x = a.x + ((b.x - a.x) * j) / 20,
          z = a.z + ((b.z - a.z) * j) / 20;
        expect(game.solid(x, z, 0.34)).toBe(Math.abs(u) > 4);
        const deck = game.walks!.sample(x, z);
        if (Math.abs(u) < 2.87) expect(deck).toBeUndefined();
        else expect(deck!.y - terrainHeight(x, z)).toBeCloseTo(0.2, 1);
      }
    }
  }
});

test("the actual reservoir shuttle keeps all six body samples off kerbs and below the crown", () => {
  const { game } = build();
  let count = 0,
    worst = 0,
    clearance = 10;
  for (const track of network().routes) {
    const near = track.points.filter(
      (p) => p.z >= -172 && p.z < -44 && p.x > 160 && p.x < 211 && p.y > 40,
    );
    if (!near.length) continue;
    expect(track.line.service).toBe("校内");
    const scale = 0.69;
    for (let s = near[0]!.s - 6; s < near.at(-1)!.s + 6; s += 0.1) {
      const pose = coachPose(track, s, scale);
      for (const a of [-pose.half, 0, pose.half])
        for (const b of [-pose.width, pose.width]) {
          const x = pose.x + pose.dx * a - pose.dz * b,
            z = pose.z + pose.dz * a + pose.dx * b;
          expect(game.solid(x, z, 0.01)).toBe(false);
          expect(game.walks!.sample(x, z)).toBeUndefined();
          if (!underLingyun(x, z)) continue;
          let best = Infinity,
            dist = 0;
          for (const row of rows) {
            const d = (x - row.x) ** 2 + (z - row.z) ** 2;
            if (d < best) {
              best = d;
              dist = Math.abs((x - row.x) * row.nx + (z - row.z) * row.nz);
            }
          }
          count++;
          worst = Math.max(worst, dist);
          clearance = Math.min(clearance, 0.56 + Math.sqrt(4.16 ** 2 - dist ** 2) - 3.36 * scale);
        }
    }
  }
  expect(count).toBeGreaterThan(6000);
  expect(worst).toBeLessThan(2.87);
  expect(clearance).toBeGreaterThan(1.1);
});

test("the ridge catches landings, launches under the crown are blocked and legacy saves move clear", () => {
  const { game, cover } = build();
  const map = roofMap();
  expect(cover.userData.roofSurface).toBe(true);
  map.indexSurface(cover);
  game.roofSurface = map.surfaces.height;
  game.roofHeight = map.height;
  const { x, z } = rows[Math.floor(rows.length / 2)]!;
  expect(map.height(x, z)).toBeGreaterThan(terrainHeight(x, z) + 6);
  expect(map.surfaces.height(x, z, true)).toBeGreaterThan(terrainHeight(x, z) + 6);
  expect(map.surfaces.height(179, -70)).toBeUndefined();
  expect(game.teleport({ x, z })).toBeTruthy();
  expect(game.toggleFlight()).toContain("走出隧道");
  expect(game.flying).toBe(false);
  expect(game.teleport({ x: 188.85, z: -39.2 })).toBeTruthy();
  expect(game.toggleFlight()).not.toContain("走出隧道");
  expect(game.flying).toBe(true);
  const seed = new Game().snapshot();
  for (const driving of [false, true]) {
    const here = { x: 193.75, z: -63.3, yaw: 0.15 };
    expect(game.solid(here.x, here.z, 0.34)).toBe(true);
    game.restore({
      ...seed,
      visited: [4, 13],
      player: here,
      driving,
      car: driving ? here : seed.car,
    });
    const at = game.subject;
    expect(game.visited.has(13)).toBe(true);
    expect(game.driving).toBe(driving);
    expect(game.solid(at.x, at.z, 0.34)).toBe(false);
    expect(Math.hypot(at.x - here.x, at.z - here.z)).toBeLessThan(5);
  }
});
