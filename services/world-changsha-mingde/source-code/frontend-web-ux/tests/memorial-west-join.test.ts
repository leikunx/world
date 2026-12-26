import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { laterBend, landscapeRevision } from "../src/edition";
import { bridge, laneLights } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, readSave, surface } from "../src/navigation";
import { trees } from "../src/plantings";
import { gap, pathWidth, survey, type Point } from "../src/site";
import { wallCrossing, wallRoad } from "../src/wall-plan";
import { kerbTop, onCourtKerb, westLane, westLaneJoin } from "../src/west-court-plan";
import { westCourt } from "../src/west-court";

test("the west gallery spur meets both paved surfaces with an open kerb at both detail levels", () => {
  if (!laterBend) return;
  const { west, east, north, south, asphaltTop, crossingTop } = westLaneJoin;
  const { p, kind } = survey.find(({ id }) => id === "470178147")!;
  const half = pathWidth(kind) / 2;
  const materials = Object.fromEntries(
    ["plain", "asphalt", "paving", "mark", "flagstone"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    westCourt(b);
    const [ramp] = [...b.items.values()]
      .filter(({ mat }) => mat.name === "asphalt")
      .flatMap(({ matrices }) => matrices);
    expect(ramp).toBeDefined();
    for (const [localZ, z] of [
      [-0.5, north],
      [0.5, south],
    ] as const) {
      const start = new Vector3(-0.5, 0.5, localZ).applyMatrix4(ramp!);
      const end = new Vector3(0.5, 0.5, localZ).applyMatrix4(ramp!);
      expect(start.x).toBeCloseTo(west, 8);
      expect(start.y).toBeCloseTo(asphaltTop, 8);
      expect(start.z).toBeCloseTo(z, 8);
      const streetDistance = Math.min(
        ...p.slice(1).map((next, i) => gap(start.x, start.z, p[i]!, next)),
      );
      expect(streetDistance).toBeLessThan(half);
      expect(end.x).toBeCloseTo(wallCrossing.west, 8);
      expect(end.y).toBeCloseTo(wallRoad.top, 8);
      expect(end.z).toBeCloseTo(z, 8);
    }
  }
  for (let z = north; z <= south; z += 0.05) {
    expect(onCourtKerb(...westLane(z, half + 0.13))).toBeFalse();
    expect(surface(west - 0.01, z)).toBeCloseTo(0.095, 8);
    expect(surface(west, z)).toBeCloseTo(0.095, 8);
    expect(surface((west + east) / 2, z)).toBeCloseTo((0.095 + crossingTop) / 2, 8);
    expect(surface(east, z)).toBeCloseTo(crossingTop, 8);
    expect(surface(east + 0.01, z)).toBeCloseTo(crossingTop, 8);
  }
  expect(surface(...westLane(bridge.z, -half - 0.13))).toBe(kerbTop);
  expect(surface(...westLane(south + 0.2, half + 0.13))).toBe(kerbTop);
});

test("walkers can turn between the west lane and the gallery road around the retained obstacles", () => {
  if (!laterBend) return;
  const { z } = bridge;
  const radius = 2;
  const [lane] = westLane(z, 1.5);
  const turnX = lane + radius;
  const approach = Array.from({ length: 71 }, (_, i): Point => [turnX + (70 - i) * 0.06, z]);
  for (const direction of [-1, 1]) {
    const curve = Array.from({ length: 54 }, (_, i): Point => {
      const angle = (i * Math.PI) / 106;
      return [turnX - radius * Math.sin(angle), z + direction * radius * (1 - Math.cos(angle))];
    });
    const laneRun = Array.from(
      { length: 50 },
      (_, i): Point => [lane, z + direction * (radius + (i + 1) * 0.06)],
    );
    const route = [...approach, ...curve, ...laneRun];
    for (const points of [route, [...route].reverse()]) {
      const [x, z] = points[0]!;
      const walker = { ...initial(), x, z };
      for (const [x, z] of points) expect(footstep(walker, x, z)).toBeTrue();
    }
  }
  const lamp = laneLights.find(([x, z]) => x === -0.59 && z === -103)!;
  expect(allowed(lamp[0], lamp[1])).toBeFalse();
  expect(allowed(lamp[0], lamp[1] + 0.55)).toBeTrue();
  const tree = trees.find(
    ({ x, z, movedToWallVerge }) => movedToWallVerge && x > 0.33 && x < 2 && z > westLaneJoin.south,
  )!;
  expect(tree.z - westLaneJoin.south).toBeGreaterThan((tree.h * 0.053) / 2 + 0.31);
  expect(allowed(tree.x, tree.z)).toBeFalse();
  expect(allowed(tree.x, westLaneJoin.south - 0.03)).toBeTrue();

  const save = { ...initial(), x: 0, z, yaw: 0.6, dusk: true, visited: ["walk"] };
  const flight = { ...save, flying: true, altitude: 0.07 };
  for (const landscape of [6, 7, landscapeRevision]) {
    for (const state of [save, flight])
      expect(readSave(JSON.stringify({ v: 1, layout: 6, landscape, ...state }))).toEqual(state);
  }
});
