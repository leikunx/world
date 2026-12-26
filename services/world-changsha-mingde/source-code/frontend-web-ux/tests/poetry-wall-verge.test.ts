import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { poetryWallTrees } from "../src/campus-rows";
import { laterBend, landscapeRevision } from "../src/edition";
import { offset, versePath } from "../src/fixtures";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { allowed, initial, readSave } from "../src/navigation";
import { trees } from "../src/plantings";
import { poetryWallVerge } from "../src/poetry-wall-verge";
import { boundary, gap, inside, line, pathWidth, survey, type Point } from "../src/site";
import { trailTrip } from "../src/trails";

test("the dormitory trees keep the long wall and its south corner visible", () => {
  if (!laterBend) return;
  const start = versePath.at(-2)!;
  const end = versePath.at(-1)!;
  for (const { x, z, r } of trees) {
    if (inside(x, z, boundary)) expect(gap(x, z, start, end)).toBeGreaterThan(r);
  }
  expect(trees.filter((tree) => tree.campusRow === "residence").length).toBeGreaterThan(0);
});

test("the inner wall and dormitory crossing stay walkable", () => {
  const [x, z] = versePath.at(-2)!;
  const [endX, endZ] = versePath.at(-1)!;
  const yaw = -Math.atan2(endZ - z, endX - x);
  const length = Math.hypot(endX - x, endZ - z);
  for (let distance = 2; distance < length - 2; distance += 0.25)
    expect(allowed(...offset([x, z, yaw], distance, 2.9))).toBeTrue();
  for (let crossing = 142; crossing <= 164; crossing += 0.125)
    expect(allowed(crossing, 69.6 + (crossing - 141) * 0.06)).toBeTrue();
});

test("both detail tiers keep the hedge below the panels and off the roadway", () => {
  const materials = {
    leaves: new MeshBasicMaterial({ name: "leaves" }),
    grass: new MeshBasicMaterial({ name: "grass" }),
  };
  const start = versePath.at(-2)!;
  const end = versePath.at(-1)!;
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const along = ([x, z]: Point) =>
    ((x - start[0]) * (end[0] - start[0]) + (z - start[1]) * (end[1] - start[1])) / length;
  const crossing = along(line(470178201)[0]!);
  const road = line(470178142);
  const roadHalf = pathWidth("residential") / 2;
  for (const low of [true, false]) {
    const builder = new Builder({ materials } as unknown as Library, low);
    poetryWallVerge(builder);
    const leaves = [...builder.items.values()].find(({ shape }) => shape === "sprig");
    const beds = [...builder.items.values()].find(({ mat }) => mat === materials.grass);
    if (!laterBend) {
      expect(leaves).toBeUndefined();
      expect(beds).toBeUndefined();
      continue;
    }
    expect(leaves).toBeDefined();
    expect(beds?.matrices).toHaveLength(2);
    const spans = beds!.matrices.map((matrix) => {
      const corners: number[] = [];
      for (const x of [-0.5, 0.5])
        for (const z of [-0.5, 0.5]) {
          const p = new Vector3(x, 0.5, z).applyMatrix4(matrix);
          expect(p.y).toBeGreaterThan(0.1);
          expect(inside(p.x, p.z, boundary)).toBeTrue();
          expect(road.slice(1).every((b, i) => gap(p.x, p.z, road[i]!, b) > roadHalf)).toBeTrue();
          corners.push(along([p.x, p.z]));
        }
      return [Math.min(...corners), Math.max(...corners)] as const;
    });
    expect(spans[0]![0]).toBeLessThan(7);
    expect(spans[0]![1]).toBeGreaterThan(24);
    expect(spans[0]![1]).toBeLessThan(crossing - 5);
    expect(spans[1]![0]).toBeGreaterThan(crossing + 5);
    expect(spans[1]![0]).toBeLessThan(38);
    expect(spans[1]![1]).toBeGreaterThan(67);
    expect(spans[1]![1]).toBeLessThan(length - 12);
    const starts: number[] = [];
    for (const matrix of leaves!.matrices) {
      starts.push(along([matrix.elements[12]!, matrix.elements[14]!]));
      for (const x of [-0.5, 0.5])
        for (const y of [-0.5, 0.5])
          for (const z of [-0.5, 0.5]) {
            const p = new Vector3(x, y, z).applyMatrix4(matrix);
            expect(p.y).toBeLessThan(0.51);
            expect(inside(p.x, p.z, boundary)).toBeTrue();
            expect(road.slice(1).every((b, i) => gap(p.x, p.z, road[i]!, b) > roadHalf)).toBeTrue();
            expect(Math.abs(along([p.x, p.z]) - crossing)).toBeGreaterThan(5);
            expect(along([p.x, p.z])).toBeLessThan(length - 12);
          }
    }
    expect(starts.some((distance) => distance < crossing - 5)).toBeTrue();
    expect(starts.some((distance) => distance > crossing + 5)).toBeTrue();
  }
});

test("the new dormitory-side crowns grow off the lanes and preserve saved positions", () => {
  if (!laterBend) {
    expect(poetryWallTrees).toHaveLength(0);
    return;
  }
  expect(poetryWallTrees).toHaveLength(4);
  const paths = survey.filter(({ kind }) => pathWidth(kind));
  for (const { x, z, h, seed } of poetryWallTrees) {
    expect(trees.filter((tree) => tree.seed === seed)).toHaveLength(1);
    expect(inside(x, z, boundary)).toBeTrue();
    for (const { kind, p } of paths)
      for (let i = 1; i < p.length; i++) {
        expect(gap(x, z, p[i - 1]!, p[i]!)).toBeGreaterThan(pathWidth(kind) / 2 + 0.045 * h);
      }
    for (const altitude of [0, 2.25]) {
      const saved = {
        ...initial(),
        v: 1,
        layout: 6,
        landscape: 7,
        visited: ["gate"],
        x,
        z,
        altitude,
        flying: altitude > 0,
      };
      expect(allowed(x, z, altitude)).toBeFalse();
      const restored = readSave(JSON.stringify(saved))!;
      expect(restored).toMatchObject({ altitude, visited: ["gate"] });
      expect(allowed(restored.x, restored.z, altitude)).toBeTrue();
      expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(1.2);
      expect(readSave(JSON.stringify({ ...saved, landscape: landscapeRevision }))).toBeUndefined();
      expect(readSave(JSON.stringify({ ...saved, x: restored.x, z: restored.z }))).toEqual(
        restored,
      );
    }
  }
});

test("the poetry wall approaches and nearby reference walks complete in both directions", () => {
  for (const id of ["R13", "R21", "R23", "R24"]) {
    for (const reverse of [false, true]) {
      const { start, dest } = trailTrip(id, reverse)!;
      const state = initial(start);
      let arrived = false;
      const walk = guided(
        state,
        dest,
        () => {},
        () => (arrived = true),
      )!;
      let running = true;
      for (let frame = 0; frame < 7200 && running; frame++) running = walk.frame(1 / 60);
      expect(arrived, id + (reverse ? " reverse" : " forward")).toBeTrue();
    }
  }
});
