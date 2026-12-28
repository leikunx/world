import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { network, sample } from "../src/pages/home/transit-path";
import { lines, platforms } from "../src/pages/home/transit-lines";
import { beside, platformBase, waitingPoint } from "../src/pages/home/transit-platform";
import { Fleet, overlaps, coachPose, playerBody } from "../src/pages/home/transit-fleet";
import { terrainHeight } from "../src/pages/home/relief";
import { baichengApproaches } from "../src/pages/home/baicheng-ramps";
import { yanwuApproaches } from "../src/pages/home/yanwu-ramps";
import { chenWalk } from "../src/pages/home/atlas";

const { routes, stops } = network();
const active = lines.filter((l) => l.service !== "限行绕行");

test("nearby coaches match a full scan across cell boundaries and fleet ticks", () => {
  const fleet = new Fleet(routes);
  for (const dt of [0, 0.1, 1.25, 3.52]) {
    fleet.advance(dt);
    for (const { pose } of fleet.buses) {
      for (const d of [-18, 0, 18]) {
        const x = pose.x + d;
        const z = pose.z - d;
        const filter = (buses: readonly (typeof fleet.buses)[number][]) =>
          buses
            .filter((b) => !b.away && Math.abs(b.pose.x - x) <= 18 && Math.abs(b.pose.z - z) <= 18)
            .map((b) => b.index);
        expect(filter(fleet.nearby(x, z, 18))).toEqual(filter(fleet.buses));
      }
    }
    expect(fleet.nearby(0, 0, 19)).toBe(fleet.buses);
    expect(fleet.nearby(0, 0, 18).length).toBeLessThan(fleet.buses.length);
  }
});

test("每条线路按行车方向停在站牌一侧，限行方案不重复计车", () => {
  expect(new Set(active.map((l) => l.number)).size).toBe(40);
  expect(active).toHaveLength(40);
  expect(stops.size).toBe(Object.keys(platforms).length);
  expect(new Set(Object.values(platforms).map((p) => p[0])).size).toBe(33);
  expect(stops.size).toBe(45);
  expect([...stops.values()].filter((s) => !s.flag)).toHaveLength(19);
  for (const line of lines) {
    const calls = routes.filter((r) => r.line === line).flatMap((r) => r.calls.map((c) => c.id));
    expect(calls).toEqual(line.trips.flatMap((t) => t.calls));
    if (line.service === "限行绕行")
      expect(active.some((l) => l.number === line.number)).toBe(true);
  }
  for (const r of routes) {
    let prev = -Infinity;
    for (const c of r.calls) {
      expect(c.s).toBeGreaterThan(prev + 8);
      expect(c.s).toBeLessThan(r.length);
      const p = sample(r, c.s),
        q = stops.get(c.id)!;
      const offset = Math.abs(platforms[c.id][4]);
      expect(p.raised).toBe(false);
      expect(Math.hypot(p.x - p.dz * offset - q.x, p.z + p.dx * offset - q.z)).toBeLessThan(1.3);
      expect(q.services.some((s) => s.line === r.line && s.to === c.to)).toBe(true);
      prev = c.s;
    }
  }
  const served = (id: "north" | "mansion") =>
    stops
      .get(id)!
      .services.map((a) => a.line.number)
      .sort();
  expect(served("north")).toEqual(["1", "45", "87"]);
  expect(served("mansion")).toEqual(["2", "29", "310", "47", "48", "87", "92"]);
});

test("陈嘉庚铜像前的步行落点和第一步都在校车行驶范围外", () => {
  const { x, z } = chenWalk;
  const space = { x, z, y: terrainHeight(x, z), dx: 0, dz: 1, half: 1, width: 1 };
  for (const route of routes) {
    if (route.line.service !== "校内") continue;
    for (let s = 0; s < route.length; s += 0.5) {
      const p = sample(route, s);
      if (Math.abs(p.x - x) > 7 || Math.abs(p.z - z) > 7) continue;
      expect(overlaps(coachPose(route, s, 0.69), space, 0.3), route.line.number).toBe(false);
    }
  }
});

test("站台不悬空、不埋入山坡，候车点不占车道", () => {
  for (const p of stops.values()) {
    const { y, slope } = platformBase(p);
    let lowest = Infinity,
      highest = -Infinity;
    for (let i = -20; i <= 20; i++)
      for (let j = -10; j <= 10; j++) {
        const u = ((p.flag ? 0.665 : 4.19) * i) / 20,
          v = ((p.flag ? 0.28 : 1.28) * j) / 10;
        const q = beside(p, u, v);
        const lift = y + slope * u - terrainHeight(q.x, q.z);
        lowest = Math.min(lowest, lift);
        highest = Math.max(highest, lift);
      }
    expect(lowest).toBeGreaterThan(0.01);
    expect(highest).toBeLessThan(0.36);
    const { point } = waitingPoint(p);
    expect(
      Math.abs(platforms[p.id][4]) - (point.x - p.x) * p.dz + (point.z - p.z) * p.dx,
    ).toBeGreaterThan(1.8);
  }
});

test("Blender 车身含灯组长 10.529 米，轮胎半径与摆放高度一致，四种组件都有顶点色", async () => {
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../src/pages/home/transit.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  for (const name of ["Coach", "Wheel", "Shelter", "Flag"]) {
    const part = scene.getObjectByName(name) as T.Mesh;
    expect(part.isMesh).toBe(true);
    expect(part.geometry.hasAttribute("color")).toBe(true);
    const bounds = new T.Box3().setFromObject(part);
    if (name === "Coach") {
      expect(bounds.max.y).toBeLessThan(3.4);
      expect(bounds.max.x - bounds.min.x).toBeCloseTo(10.529, 2);
    }
    if (name === "Wheel") expect(bounds.min.y + 0.463).toBeCloseTo(0, 2);
  }
});

test("沿真实网格核对大学路下穿与演武匝道的梁底净空", () => {
  const scene = new T.Scene();
  baichengApproaches(scene);
  yanwuApproaches(scene);
  const ray = new T.Raycaster(undefined, new T.Vector3(0, 1, 0), 0.16, 10);
  function check(line: string, x: number, z: number, radius: number) {
    const r = routes.find((r) => r.line.number === line)!;
    let overhead = 0,
      min = Infinity;
    for (let s = 0; s < r.length; s += 0.75) {
      const p = sample(r, s);
      if (Math.hypot(p.x - x, p.z - z) > radius || p.y > 10) continue;
      for (const side of [-1.325, 0, 1.325]) {
        ray.ray.origin.set(p.x - side * p.dz, p.y, p.z + side * p.dx);
        const hit = ray.intersectObjects(scene.children, false)[0];
        if (hit) {
          min = Math.min(min, hit.distance);
          overhead++;
        }
      }
    }
    expect(overhead).toBeGreaterThan(15);
    expect(min).toBeGreaterThan(4.1);
  }
  check("2", -454, 159, 30);
  check("22", -1476, 161, 28);
});

test("a turning coach honours the walking radius at both bumper corners", () => {
  const coach = { x: 0, z: 0, y: 12, dx: 1, dz: 0, half: 3.65, width: 0.92 };
  for (const side of [-1, 1])
    for (const face of [-1, 1]) {
      const p = playerBody(
        {
          x: face * (coach.half + 0.33),
          z: side * (coach.width + 0.33),
          yaw: Math.atan2(face, -side),
        },
        12,
        false,
      );
      // The rotated square alone leaves an uncovered corner.
      const body = { ...p, footRadius: undefined };
      expect(overlaps(coach, body, 0.02)).toBe(false);
      expect(overlaps(coach, p)).toBe(true);
      expect(overlaps(p, coach)).toBe(true);
      expect(overlaps(coach, { ...p, y: 16 })).toBe(false);
      expect(overlaps(coach, { ...p, x: p.x + face * 0.5 })).toBe(false);
    }
});
