import { test, expect } from "bun:test";
import { Vector3, Box3, Matrix4 } from "three";
import {
  artFront,
  artCorner,
  squareTrees,
  artDoors,
  sideSlope,
  frontPosts,
} from "../src/arts-square-plan";
import { artSquare } from "../src/arts-square";
import { offset, southGate } from "../src/fixtures";
import { artFloor, artSteps } from "../src/hall-plan";
import { hallEntrances } from "../src/hall-directory";
import { artRoom } from "../src/hall-art";
import { exhibit } from "../src/hall-exhibit";
import { Builder, type Library } from "../src/kit";
import { scultaSolids } from "../src/sculta-solids";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";
import type { Point } from "../src/site";
import { landscapeRevision } from "../src/edition";

const entrance = hallEntrances.find((p) => p.id === "hall-arts-front")!;
const corner = artCorner;
const onArc = (radius: number, theta: number): Point => [
  corner.x - radius * Math.cos(theta),
  corner.z + radius * Math.sin(theta),
];
const local = (u: number, v: number) => offset(artFront, u, v);
const threshold = local(0, 0);
function solidModel(low: boolean) {
  const names = [
    "plain",
    "brick",
    "clear",
    "glass",
    "foyerPane",
    "paving",
    "stone",
    "lantern",
    "roof",
    "floor",
  ];
  const materials = Object.fromEntries(names.map((name, id) => [name, { id, name }]));
  const b = new Builder({ materials } as unknown as Library, low);
  const plates: string[] = [];
  artSquare(b, (t) => {
    plates.push(t);
    return "plain";
  });
  expect(plates.join("")).toBe("弼时艺术馆");
  for (const west of [false, true]) {
    artRoom(b, west);
    exhibit(b, west);
  }
  const parts: { shape: string; inverse: Matrix4; box: Box3 }[] = [];
  let panes = 0;
  for (const set of b.items.values()) {
    if (set.mat.name === "foyerPane") panes += set.matrices.length;
    for (const m of set.matrices) {
      if (m.determinant() <= 0 || !Number.isFinite(m.determinant())) throw Error(set.shape);
      const box = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)).applyMatrix4(
        m,
      );
      parts.push({ shape: set.shape, inverse: m.clone().invert(), box });
    }
  }
  expect(panes).toBe(23);
  const v = new Vector3(),
    w = new Vector3();
  function inside(x: number, y: number, z: number) {
    v.set(x, y, z);
    return parts.some(({ shape, inverse, box }) => {
      if (!box.containsPoint(v)) return false;
      const p = w.copy(v).applyMatrix4(inverse);
      if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 0.500001) return false;
      if (shape === "quarterLanding") return Math.hypot(p.x - 0.5, p.z + 0.5) <= 1;
      return shape !== "column" || Math.hypot(p.x, p.z) <= 0.5;
    });
  }
  return ([x, z]: Point) => {
    const y = surface(x, z);
    expect(allowed(x, z), "blocked " + [x, z]).toBeTrue();
    expect(inside(x, y - 0.015, z), "no tread " + [x, z, y]).toBeTrue();
    for (const dh of [0.075, 0.42, 0.91, 1.37, 1.78])
      expect(inside(x, y + dh, z), "clipped " + [x, z, y + dh]).toBeFalse();
  };
}

test("023 southwest sector agrees with map, sightline and exported kit axes", async () => {
  const way = [
    [13.04, 52.6],
    [15.57, 60.21],
    [21.06, 66.14],
    [28.68, 67.58],
  ] as const;
  for (const [x, z] of way)
    expect(Math.abs(Math.hypot(corner.x - x, corner.z - z) - corner.radius)).toBeLessThan(0.6);
  const toward = Math.atan2(artFront[0] - southGate[0], southGate[1] - artFront[1]);
  expect(Math.abs(toward + artFront[2])).toBeLessThan(0.075);
  const kit = scultaSolids(
    await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
  );
  const geo = kit.get("quarterLanding")!.clone();
  geo.center();
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new Vector3());
  const pos = geo.getAttribute("position");
  let arc = 0,
    corners = 0;
  for (let i = 0; i < pos.count; i++) {
    const radial = Math.hypot(pos.getX(i) / size.x - 0.5, pos.getZ(i) / size.z + 0.5);
    if (radial < 0.0001) corners++;
    else {
      expect(radial).toBeCloseTo(1, 4);
      arc++;
    }
  }
  expect(corners).toBeGreaterThan(0);
  expect(arc).toBeGreaterThanOrEqual(98);
});
test("both detail levels support the six concentric treads, landings, ramp and public doorways", () => {
  for (const low of [false, true]) {
    const check = solidModel(low);
    for (let i = 1; i <= 23; i++)
      for (const step of artSteps) {
        const p = onArc(corner.radius + step.edge - 0.157, (i * Math.PI) / 48);
        // The level transfer from the ramp covers the very first ray.
        const landing = i === 1;
        expect(surface(...p)).toBeCloseTo(landing ? artFloor : step.y, 5);
        check(p);
      }
    for (let n = 0; n < 36; n++) check([sideSlope.x, sideSlope.start - 0.25 * n]);
    for (const p of [
      [sideSlope.x, 53.72],
      [10.52, 53.72],
      [11.63, 53.72],
      [artDoors.west, 52.65],
      [artDoors.west, 52.26],
      [29.4, artDoors.east],
      [29.05, artDoors.east],
      threshold,
      local(0, -1),
      local(0, -7),
    ] as Point[])
      check(p);
    for (const site of squareTrees) expect(allowed(site.x, site.z)).toBeFalse();
    for (const p of frontPosts) expect(allowed(...p)).toBeFalse();
    expect(allowed(...onArc(corner.radius, 0.35))).toBeFalse();
  }
});
function both(points: Point[]) {
  const state = { ...initial(), x: points[0]![0], z: points[0]![1] };
  for (const [x, z] of [...points.slice(1), ...points.slice(0, -1).reverse()]) {
    const d = Math.hypot(x - state.x, z - state.z);
    const n = Math.ceil(d / 0.103);
    state.yaw = Math.atan2(x - state.x, state.z - z);
    for (let i = 0; i < n; i++) {
      const y = surface(state.x, state.z);
      move(state, d / (n * 5.2), 1, 0, 0);
      expect(Math.abs(surface(state.x, state.z) - y)).toBeLessThan(0.18);
    }
    expect(state.x, "target " + [x, z]).toBeCloseTo(x, 4);
    expect(state.z, "target " + [x, z]).toBeCloseTo(z, 4);
    expect(
      readSave(JSON.stringify({ ...state, layout: 6, landscape: landscapeRevision, v: 1 })),
    ).toEqual(state);
  }
}
test("the south gate route can detour onto both public floors and leave by the same stairs or the left ramp", () => {
  const mid: Point = [artDoors.west, artDoors.east];
  both([
    [4, 65],
    [entrance.x, entrance.z],
    threshold,
    mid,
    [artDoors.west, 49.3],
    [8, 49.3],
    [artDoors.west, 49.3],
    mid,
    [32.25, artDoors.east],
    [32.25, 71.7],
  ]);
  both([
    [sideSlope.x, 64],
    [sideSlope.x, 53.72],
    [11.96, 53.72],
    ...Array.from({ length: 13 }, (_, i) => onArc(16.17, 0.055 + (i * (Math.PI / 4 - 0.055)) / 12)),
    threshold,
    mid,
  ]);
  expect(landOrFly({ ...initial(), x: mid[0], z: mid[1] })).toBeFalse();
  expect(surface(...mid)).toBeCloseTo(artFloor);
});
test("a formerly open flight over the plaza survives the raised floor, without rescuing an invalid new slot", () => {
  const prior = {
    ...initial(),
    layout: 6,
    landscape: 5,
    v: 1,
    x: 15.5,
    z: 60.68,
    altitude: 0.4,
    flying: true,
    dusk: true,
    visited: ["gate"],
  };
  const restored = readSave(JSON.stringify(prior));
  expect(restored).toBeDefined();
  expect(restored?.dusk).toBeTrue();
  expect(restored?.visited).toEqual(prior.visited);
  expect(allowed(restored!.x, restored!.z, restored!.altitude)).toBeTrue();
  expect(readSave(JSON.stringify({ ...prior, landscape: landscapeRevision }))).toBeUndefined();
  expect(
    readSave(JSON.stringify({ ...restored, v: 1, layout: 6, landscape: landscapeRevision })),
  ).toEqual(restored);
});

test("023 keeps the filed bearing for the NE study and faces the active elevation toward the south gate", async () => {
  const { fronts, elevationYaw } = await import("../src/atlas/elevation-list");
  expect(fronts.get("arts")).toBeCloseTo((139.5 * Math.PI) / 180, 7);
  for (const [key, angle] of fronts)
    expect(elevationYaw(key)).toBeCloseTo(key === "arts" ? -Math.PI / 4 : angle, 7);
  expect(elevationYaw("arts")).toBe(artFront[2]);
  expect(elevationYaw("unregistered")).toBeUndefined();
});

test("previously invalid flight slots inside the old museum remain invalid after the renovation", () => {
  const prior = { ...initial(), v: 1, layout: 6, landscape: 5, flying: true };
  for (const [x, z, altitude] of [
    [21.2, 52.99, 5.8],
    [28.69, 60.5, 5.8],
    [30.4, 48.65, 0.1],
    [28.75, 60.5, 2.1],
    [35.5, 45.14, 2.2],
  ] as const) {
    expect(allowed(x, z, altitude)).toBeFalse();
    expect(readSave(JSON.stringify({ ...prior, x, z, altitude }))).toBeUndefined();
  }
});
