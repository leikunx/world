import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import { memorialCrossing } from "../src/court-art";
import { walks } from "../src/covered-plan";
import { coveredWalk } from "../src/covered-walk";
import { landscapeRevision, laterBend, revisedGround } from "../src/edition";
import { bridge } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, readSave, surface } from "../src/navigation";
import { clear } from "../src/path";
import { bambooBeds, trees } from "../src/plantings";
import {
  wallBridgeApproach,
  wallCrossing,
  wallOuterCurb,
  wallPortal,
  wallRoad,
} from "../src/wall-plan";

test("the asphalt separates the north gallery slabs at both detail levels", () => {
  if (!laterBend) return;
  const { west, east, north, south } = wallCrossing;
  const materials = Object.fromEntries(
    [
      "plain",
      "asphalt",
      "flagstone",
      "path",
      "brick",
      "stone",
      "shadow",
      "lantern",
      "roof",
      "mark",
    ].map((name) => [name, new MeshBasicMaterial({ name })]),
  );
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    coveredWalk(b);
    memorialCrossing(b);
    function parts(material: string, tint?: number) {
      return [...b.items.values()]
        .filter((item) => item.mat.name === material)
        .flatMap(({ matrices, colors }) =>
          matrices.filter((_, i) => tint === undefined || colors[i]!.getHex() === tint),
        )
        .map(({ elements }) => elements);
    }

    const asphalt = parts("asphalt");
    expect(asphalt).toHaveLength(2);
    for (const [p, ends] of [
      [asphalt[0]!, { west, east }],
      [asphalt[1]!, wallBridgeApproach],
    ] as const) {
      expect(p[12] - p[0] / 2).toBeCloseTo(ends.west, 8);
      expect(p[12] + p[0] / 2).toBeCloseTo(ends.east, 8);
      expect(p[14] - p[10] / 2).toBeCloseTo(north, 8);
      expect(p[14] + p[10] / 2).toBeCloseTo(south, 8);
      expect(p[13] + p[5] / 2).toBeCloseTo(wallRoad.top, 8);
    }
    expect(east).toBe(wallRoad.west);
    expect(wallBridgeApproach.west).toBe(wallRoad.east);
    expect(wallBridgeApproach.east).toBe(bridge.start);
    const marks = parts("mark");
    expect(marks.filter((p) => p[0] > 5).map((p) => p[14])).toEqual([
      north + 0.337,
      north + 0.337,
      south - 0.337,
    ]);
    expect(marks.filter((p) => p[0] < 1)).toHaveLength(6);
    expect(
      parts("stone").some((p) => Math.abs(p[13] + p[5] / 2 - wallPortal.beamTop) < 1e-8),
    ).toBeTrue();

    const isMainFloor = (part: readonly number[]) => part[12] === walks[0].x && part[0] === 4.17;
    const finish = revisedGround ? "path" : "flagstone";
    const floor = parts(finish, revisedGround ? 0xd4d7e0 : 0xc5b8a4).filter(isMainFloor);
    expect(floor).toHaveLength(2);
    expect(floor[0]![14] + floor[0]![10] / 2).toBeCloseTo(north, 8);
    expect(floor[1]![14] - floor[1]![10] / 2).toBeCloseTo(south, 8);
    expect(parts(revisedGround ? "flagstone" : "path").some(isMainFloor)).toBeFalse();
    for (const p of floor) expect(p[13]! + p[5]! / 2).toBeCloseTo(0.13, 8);
  }
});

test("the road and gallery remain open between the new piers in both directions", () => {
  if (!laterBend) return;
  const { west, north, south } = wallCrossing;
  for (const z of [north + 0.04, bridge.z, south - 0.04]) {
    const east = bridge.start - 0.5;
    expect(clear([west, z], [east, z])).toBeTrue();
    expect(clear([east, z], [west, z])).toBeTrue();
    for (let x = west; x <= east; x += 0.05) expect(surface(x, z)).toBe(wallRoad.top);
  }
  expect(clear([bridge.start - 1, bridge.z], [bridge.start + 1, bridge.z])).toBeTrue();
  const { x, z, half, step } = walks[0];
  for (const side of [-1, 1]) {
    expect(allowed(x + side * half, wallPortal.north)).toBeFalse();
    expect(allowed(x + side * half, wallPortal.south)).toBeFalse();
    expect(allowed(x + side * half, z + 5 * step)).toBeTrue();
  }
  expect(allowed(x, bridge.z, 2)).toBeTrue();
  expect(allowed(x, bridge.z, 2.55)).toBeFalse();

  const saved = { ...initial(), x, z: bridge.z, yaw: 0.6, dusk: true, visited: ["walk"] };
  expect(readSave(JSON.stringify({ v: 1, layout: 6, landscape: 7, ...saved }))).toEqual(saved);
  const st = { ...saved };
  for (let z = north - 1; z <= south + 1; z += 0.05) expect(footstep(st, x, z)).toBeTrue();
  for (let z = south + 1; z >= north - 1; z -= 0.05) expect(footstep(st, x, z)).toBeTrue();
});

test("the shortened bed and relocated stems clear the road, and old saves can resume", () => {
  if (!laterBend) return;
  expect(bambooBeds[1]!.z - bambooBeds[1]!.depth / 2).toBeGreaterThan(wallRoad.south + 0.6);
  const relocated = trees.filter((tree) => tree.movedToWallVerge);
  expect(relocated.length).toBeGreaterThan(0);
  for (const { z, h } of relocated) {
    const clearance = Math.max(wallRoad.north - z, z - wallRoad.south);
    expect(clearance).toBeGreaterThan((h * 0.053) / 2 + 0.31);
  }
  const { x, half } = walks[0];
  const tree = relocated[0]!;
  for (const point of [
    [x + half, wallPortal.north],
    [tree.x, tree.z],
  ] as const) {
    const saved = {
      ...initial(),
      x: point[0],
      z: point[1],
      yaw: 0.6,
      dusk: true,
      visited: ["walk"],
    };
    const slot = { v: 1, layout: 6, landscape: 7, ...saved };
    const restored = readSave(JSON.stringify(slot))!;
    expect(restored).toMatchObject({ yaw: saved.yaw, dusk: saved.dusk, visited: saved.visited });
    expect(allowed(restored.x, restored.z)).toBeTrue();
    expect(Math.hypot(restored.x - saved.x, restored.z - saved.z)).toBeLessThan(1);
    expect(readSave(JSON.stringify({ ...slot, landscape: landscapeRevision }))).toBeUndefined();
  }

  const flight = {
    ...initial(),
    x: 43,
    z: wallRoad.south + 0.09,
    flying: true,
    altitude: 0.04,
    v: 1,
    layout: 6,
    landscape: 7,
  };
  const restored = readSave(JSON.stringify(flight))!;
  expect(restored).toMatchObject({ x: flight.x, z: flight.z, flying: true });
  expect(restored.altitude).toBeGreaterThan(wallOuterCurb.top - 0.12);
  expect(readSave(JSON.stringify({ ...flight, landscape: landscapeRevision }))).toBeUndefined();
});
