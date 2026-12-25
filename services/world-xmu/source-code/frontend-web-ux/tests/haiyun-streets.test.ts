import { teachingPoint, teachingSite } from "../src/pages/home/zengcuoan-plan";
import { zengcuoanTeaching } from "../src/pages/home/zengcuoan-teaching";
import { expect, test } from "bun:test";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { sportsLocal, sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { perimeter, wallRuns } from "../src/pages/home/perimeter";
import { perimeterFinish } from "../src/pages/home/perimeter-plan";
import { apartmentGate, apartmentHall, apartmentWings } from "../src/pages/home/east-plan";
import { apartmentCourts } from "../src/pages/home/apartment-courts";
import { terrainHeight } from "../src/pages/home/relief";
import { dormSteps } from "../src/pages/home/housing-steps";
import { walks } from "../src/pages/home/walk-surfaces";
import { Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { twinPortal } from "../src/pages/home/apartment-portal";
import { apartmentWalk } from "../src/pages/home/apartment-walk";
import { haiyunLanes } from "../src/pages/home/haiyun-tour";
import { walkFromScene } from "../src/pages/home/scene-guide";

test("the iron rail along the track changes to planted mesh on the north path", () => {
  const edge = wallRuns().filter((r) => {
    const [u] = sportsLocal(r.x, r.z);
    return r.name === "学生公寓与运动场" && Math.abs(u - 81) < 1;
  });
  expect(edge.map(perimeterFinish)).toEqual(["track", "climber", "climber"]);
  // The three spans are on one alignment. A change of material must not open
  // a gap or leave another barrier against the playing surface.
  const c = new Campus(new Scene(), new Game(), true);
  perimeter(c);
  for (let v = 1; v < 312; v += 0.5) {
    const [x, z] = sportsPoint(81, v);
    expect(c.game.solid(x, z, 0.22), String(v)).toBe(true);
    for (const offset of [-1.8, 1.8]) {
      const [a, b] = sportsPoint(81 + offset, v);
      expect(c.game.solid(a, b, 0.34), String(v)).toBe(false);
    }
  }
});

test("the glazed stair drums frame an open gatehouse, with load-bearing side galleries", () => {
  const c = new Campus(new Scene(), new Game(), true);
  apartmentCourts(c, terrainHeight);
  const { x, z, yaw } = apartmentHall;
  c.place(x, z, yaw);
  for (const u of [-1.85, 0, 1.85]) {
    for (let v = -16; v < 12; v += 0.19) {
      const p = c.project(u, v);
      expect(c.game.solid(p.x, p.z, 0.34)).toBe(false);
    }
  }
  for (const s of [1, -1]) {
    const p = c.project(s * 10.7, 0);
    expect(c.game.solid(p.x, p.z, 0.34)).toBe(true);
    const wing = c.project(s * 16.5, -1.2);
    const pieces = [...c.bins.values()]
      .flat()
      .filter(
        (item) =>
          item.rooftop &&
          Math.hypot(item.matrix.elements[12]! - wing.x, item.matrix.elements[14]! - wing.z) < 1.8,
      );
    expect(pieces.length).toBeGreaterThan(0);
  }
});

test("six exposed risers and working handrails reach the glazed Haiyun landing", () => {
  const c = new Campus(new Scene(), new Game(), true);
  const [x, z, yaw, , d] = apartmentWings[0]!;
  dormSteps(c, x, z, yaw, d);
  const levels = walks(c);
  c.place(x, z, yaw);
  const base = terrainHeight(x, z);
  const treads = new Set<number>();
  for (let v = 13.2; v > 9.3; v -= 0.04) {
    const p = c.project(0, v);
    const y = levels.sample(p.x, p.z)?.y ?? base;
    if (y > base + 0.02) treads.add(Math.round((y - base) * 100));
    expect(levels.blocked(p.x, p.z, y + 0.23, y + 1.68, 0.35)).toBe(false);
  }
  expect([...treads]).toEqual([15, 30, 45, 60, 75, 90]);
  for (const u of [-2.07, 2.07]) {
    const p = c.project(u, 10.8);
    expect(levels.blocked(p.x, p.z, base + 0.92, base + 1.48, 0.15)).toBe(true);
    expect(levels.blocked(p.x, p.z, base + 2.8, base + 4, 0.15)).toBe(false);
  }
});

test("the student-apartment forecourt has an arch, recessed scarlet galleries and four upper panes", () => {
  const c = new Campus(new Scene(), new Game(), true);
  twinPortal(c, terrainHeight);
  const { x, z, yaw } = apartmentHall;
  const h = terrainHeight(x, z);
  c.place(x, z, yaw);
  const models = Array.from(c.bins).flatMap(([geometry, parts]) =>
    parts.map(({ matrix, color }) => {
      const mesh = new Mesh(geometry, new MeshBasicMaterial({ color }));
      mesh.matrixWorld.copy(matrix);
      return mesh;
    }),
  );
  function hit(u: number, y: number) {
    const point = c.project(u, 4);
    const ray = new Raycaster(
      new Vector3(point.x, h + y, point.z),
      new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)),
      0,
      20,
    );
    const first = ray.intersectObjects(models, false)[0];
    if (!first) return null;
    const material = (first.object as Mesh).material as MeshBasicMaterial;
    return { v: 4 - first.distance, color: material.color.getHexString() };
  }
  for (const u of [-1.85, 0, 1.85]) for (const y of [0.4, 1.7, 3.09]) expect(hit(u, y)).toBeNull();
  // 258 shows a rounded surround in front of the opening. Both spring
  // points must connect to their piers, without a rectangular lintel infill.
  const arch = (u: number) => {
    for (let y = 5; y < 10; y += 0.05) if ((hit(u, y)?.v ?? -1) > 0.55) return y;
    return 0;
  };
  expect(arch(0)).toBeGreaterThan(8);
  for (const sign of [-1, 1]) {
    expect(arch(sign * 3.5)).toBeGreaterThan(5.1);
    expect(arch(sign * 3.5)).toBeLessThan(arch(0) - 1.28);
  }
  for (const y of [8.26, 12.27]) {
    expect(hit(0, y)?.color).toBe("be6654");
    expect(hit(0, y)!.v).toBeLessThan(0);
    expect(hit(15.1, y)?.color).toBe("be6654");
  }
  for (const u of [-4.38, -1.46, 1.46, 4.38]) {
    expect(hit(u, 18.38)?.color).toBe("acbdb2"); // centre mullion
    for (const offset of [-0.37, 0.37]) expect(hit(u + offset, 18.38)?.color).toBe("28594d");
  }
});

test("the awnings, lamps and cycle stands keep both through routes and the grey drive clear", () => {
  const c = new Campus(new Scene(), new Game(), true);
  const saved = c.seed;
  apartmentWalk(c);
  expect(c.seed).toBe(saved);
  for (const gate of [apartmentHall, apartmentGate]) {
    c.place(gate.x, gate.z, gate.yaw);
    for (let v = -17; v <= 21; v += 0.17) {
      const p = c.project(0, v);
      expect(c.game.solid(p.x, p.z, 1.35), String(v)).toBe(false);
    }
  }
  c.place(1167.48, -367, -0.046);
  for (let v = -13; v < 19; v += 0.31)
    for (let u = -3.3; u <= 3.3; u += 0.49) {
      const p = c.project(u, v);
      expect(c.game.solid(p.x, p.z, 0.41), [u, v].join(",")).toBe(false);
    }
  c.place(apartmentHall.x, apartmentHall.z, apartmentHall.yaw);
  // Keep the marked branch-library walk free of the bike stands.
  for (const start of [teachingPoint(1.85, 19.5), teachingPoint(9.3, 18)])
    for (let i = 0; i <= 140; i++) {
      const t = i / 140,
        x = start.x + t * (1102 - start.x),
        z = start.z + t * (-270 - start.z);
      expect(c.game.solid(x, z, 0.46), [x, z].join(",")).toBeFalse();
    }
  const rack = c.project(-11.5, 12.78);
  expect(c.game.solid(rack.x, rack.z, 0.24)).toBeTrue();
});

test("a corridor detail opens onto its own court on foot, with a break between the pierced rails", () => {
  expect(haiyunLanes.views.length).toBeGreaterThanOrEqual(15);
  const index = haiyunLanes.chapters?.findIndex((t) => t.name.includes("外廊")) ?? -1;
  expect(index).toBeGreaterThanOrEqual(0);
  const [walk] = walkFromScene(haiyunLanes, index);
  const c = new Campus(new Scene(), new Game(), true);
  apartmentCourts(c, terrainHeight);
  expect(c.game.solid(walk.x, walk.z, 0.36)).toBeFalse();
  const [x, y, z] = haiyunLanes.views[index]!;
  expect(Math.hypot(walk.x - x, walk.z - z)).toBeLessThan(35);
  expect(y - terrainHeight(x, z)).toBeGreaterThan(7);
});

// Independent tie points on the two rounded stair projections at zoom 19
// (434155,225420). A roof projection is not a surveyed ground point.
test("the twin stairs belong to the south classroom frontage, not the west street entrance", () => {
  const { x, z, yaw } = apartmentHall;
  expect(yaw).toBeCloseTo(teachingSite[2], 3);
  for (const [sign, tx, tz] of [
    [-1, 1116.26, -292.79],
    [1, 1138.83, -296.04],
  ] as const) {
    expect(
      Math.hypot(x + 10.7 * sign * Math.cos(yaw) - tx, z - 10.7 * sign * Math.sin(yaw) - tz),
    ).toBeLessThan(4);
  }
  for (const high of [false, true]) {
    const c = new Campus(new Scene(), new Game(), high);
    c.sign = () => {};
    zengcuoanTeaching(c);
    apartmentCourts(c, terrainHeight);
    apartmentWalk(c);
    const walk = (u: number, v: number) => {
      const p = teachingPoint(u, v);
      expect(c.game.solid(p.x, p.z, 0.36), [u, v].join("/")).toBeFalse();
    };
    // Through arch, then under the original colonnade, all the way to
    // the stairs. The main entrance and the existing two side runs stay usable.
    for (let v = 8; v < 41; v += 0.15) for (const u of [8.5, 9.3, 10.1]) walk(u, v);
    for (let u = -14; u <= 14; u += 0.08) {
      walk(u, 8.1);
      // Use the outer side of the piers to clear the stair handrails.
      for (const v of [10.1, 10.28, 10.47]) {
        walk(u, v);
        const p = teachingPoint(u, v),
          ground = terrainHeight(p.x, p.z);
        expect(
          walks(c).blocked(p.x, p.z, ground + 0.21, ground + 1.74, 0.36),
          [u, v].join("/"),
        ).toBeFalse();
      }
    }
    for (const u of [0, -12.99, 12.99]) for (let v = 6.2; v <= 8.1; v += 0.1) walk(u, v);
    for (const p of [teachingPoint(1.85, 19.5), { x: 1119.3, z: -239.3 }])
      expect(c.game.solid(p.x, p.z, 0.5)).toBeFalse();
  }
});

test("the white gallery has turned balusters and painted pipes rather than masonry joints", () => {
  const scene = new Scene();
  const c = new Campus(scene, new Game(), true);
  apartmentCourts(c, terrainHeight);
  const finishes = new Map<string, number>();
  for (const [shape, members] of c.bins) {
    if (!shape.userData.finish) continue;
    for (const item of members) {
      const color = item.color.getHexString();
      finishes.set(color, (finishes.get(color) ?? 0) + 1);
    }
  }
  // Two open galleries per court, six upper floors. Both utility runs
  // and all the repeating iron brackets belong on smooth surfaces.
  for (const pipe of ["a4a598", "d0c8b5"]) expect(finishes.get(pipe)).toBe(24);
  expect(finishes.get("67655c")).toBe(450);
  expect(finishes.get("414b56")).toBe(196);
  expect(finishes.get("eae8dd")).toBeGreaterThan(450);
  expect(finishes.get("aaa79e")).toBe(450);
  expect(finishes.get("ecebe1")).toBe(4 * 7 * 15);
  expect(finishes.has("757b80")).toBe(false);
});
