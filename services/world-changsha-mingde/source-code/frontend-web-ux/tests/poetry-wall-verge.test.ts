import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import views from "../../../test/dataset/046-诗墙/02-标准视图/现状机位.json" with { type: "json" };
import {
  poetryWallAddedTrees,
  poetryWallFrame,
  poetryWallGapTrees,
  poetryWallTrees,
} from "../src/campus-rows";
import {
  arcadeRevision,
  entryWallsRevision,
  laterBend,
  landscapeRevision,
  libraryEntryRevision,
  revisedGround,
} from "../src/edition";
import { offset, versePath } from "../src/fixtures";
import { tree } from "../src/grove";
import { guided } from "../src/guided";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { allowed, footstep, initial, readSave } from "../src/navigation";
import { trees } from "../src/plantings";
import { poetryWallVerge } from "../src/poetry-wall-verge";
import { scultaSolids } from "../src/sculta-solids";
import { boundary, gap, inside, line, pathWidth, survey, type Point } from "../src/site";
import { trailTrip } from "../src/trails";

const sprig = [
  new Vector3(-0.5, -0.5, 0),
  new Vector3(-0.5, 0.5, 0),
  new Vector3(0.5, -0.5, 0),
  new Vector3(0.5, 0.5, 0),
  new Vector3(0, 0, 0.91),
];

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
  const approaches = [
    { path: line(470178201), half: roadHalf },
    { path: line(470178202), half: pathWidth("service") / 2 },
  ];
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
    const coverage: [number, number][] = [];
    for (const matrix of leaves!.matrices) {
      starts.push(along([matrix.elements[12]!, matrix.elements[14]!]));
      if (revisedGround) {
        const stations = sprig.map((vertex) => {
          const p = vertex.clone().applyMatrix4(matrix);
          return along([p.x, p.z]);
        });
        coverage.push([Math.min(...stations), Math.max(...stations)]);
      }
      for (const x of [-0.5, 0.5])
        for (const y of [-0.5, 0.5])
          for (const z of [-0.5, 0.5]) {
            const p = new Vector3(x, y, z).applyMatrix4(matrix);
            expect(p.y).toBeLessThan(0.51);
            expect(inside(p.x, p.z, boundary)).toBeTrue();
            expect(road.slice(1).every((b, i) => gap(p.x, p.z, road[i]!, b) > roadHalf)).toBeTrue();
            if (revisedGround) {
              for (const { path, half } of approaches)
                expect(path.slice(1).every((b, i) => gap(p.x, p.z, path[i]!, b) > half)).toBeTrue();
            } else expect(Math.abs(along([p.x, p.z]) - crossing)).toBeGreaterThan(5);
            expect(along([p.x, p.z])).toBeLessThan(length - 12);
          }
    }
    expect(starts.some((distance) => distance < crossing - 5)).toBeTrue();
    expect(starts.some((distance) => distance > crossing + 5)).toBeTrue();
    if (revisedGround) {
      let connectedTo = crossing - 5;
      for (const [start, end] of coverage.sort((a, b) => a[0] - b[0])) {
        if (start > connectedTo) break;
        connectedTo = Math.max(end, connectedTo);
      }
      expect(connectedTo).toBeGreaterThan(crossing + 5);
    }
  }
});

test("the dormitory spur and branch remain walkable and wall-side saves retain their positions", () => {
  if (!revisedGround) return;
  for (const id of [470178201, 470178202]) {
    const path = line(id);
    for (const points of [path, [...path].reverse()]) {
      const [x, z] = points[0]!;
      const state = { ...initial(), x, z };
      for (let i = 1; i < points.length; i++) {
        const [startX, startZ] = points[i - 1]!;
        const [endX, endZ] = points[i]!;
        const dx = endX - startX;
        const dz = endZ - startZ;
        const steps = Math.ceil(Math.hypot(dx, dz) / 0.125);
        for (let step = 1; step <= steps; step++)
          expect(
            footstep(state, startX + (dx * step) / steps, startZ + (dz * step) / steps),
          ).toBeTrue();
      }
    }
  }
  const [wallX, wallZ, yaw] = poetryWallFrame;
  const [branchX, branchZ] = line(470178201)[0]!;
  const station = (branchX - wallX) * Math.cos(yaw) - (branchZ - wallZ) * Math.sin(yaw);
  const [x, z] = offset(poetryWallFrame, station, 0.88);
  for (const landscape of [arcadeRevision, landscapeRevision]) {
    for (const altitude of [0, 2.25]) {
      const pose = { x, z, altitude, visited: ["gate"], flying: altitude > 0 };
      const save = { ...initial(), ...pose, v: 1, layout: 6, landscape };
      expect(readSave(JSON.stringify(save))).toMatchObject(pose);
    }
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

test("wall-side crowns span the branch junction and trunks clear the paved opening", async () => {
  if (!revisedGround) {
    expect(poetryWallAddedTrees).toHaveLength(0);
    expect(trees.some((tree) => tree.seed >= 460310 && tree.seed < 460600)).toBeFalse();
    return;
  }
  const [wallX, wallZ, yaw] = poetryWallFrame;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const along = (x: number, z: number) => (x - wallX) * cos - (z - wallZ) * sin;
  const across = (x: number, z: number) => (x - wallX) * sin + (z - wallZ) * cos;
  const roads = survey.filter(({ id }) => ["470178142", "470178201", "470178202"].includes(id));
  const architecture = await Bun.file(
    new URL("../src/assets/architecture.glb", import.meta.url),
  ).arrayBuffer();
  const branch = normalizedSolid(scultaSolids(architecture).get("branch")!);
  const wood = branch.getAttribute("position");
  const materials = Object.fromEntries(
    ["bark", "plain", "shadow", "leaves"].map((name) => [name, new MeshBasicMaterial({ name })]),
  );
  const library = { materials } as unknown as Library;
  const point = new Vector3();
  for (const low of [true, false]) {
    const crowns = poetryWallAddedTrees.map((plant) => {
      expect(trees.filter((tree) => tree.seed === plant.seed)).toEqual([plant]);
      expect(plant.recentTrunk).toBeTrue();
      expect(inside(plant.x, plant.z, boundary)).toBeTrue();
      expect(allowed(plant.x, plant.z)).toBeFalse();
      const builder = new Builder(library, low);
      tree(builder, plant);
      let start = Infinity;
      let end = -Infinity;
      for (const { shape, matrices } of builder.items.values()) {
        if (shape === "sprig") {
          for (const matrix of matrices)
            for (const vertex of sprig) {
              point.copy(vertex).applyMatrix4(matrix);
              expect(point.y).toBeGreaterThan(2.5);
              expect(across(point.x, point.z)).toBeGreaterThan(0.3);
              const station = along(point.x, point.z);
              start = Math.min(start, station);
              end = Math.max(end, station);
            }
        }
        if (shape === "branch") {
          for (const matrix of matrices)
            for (let i = 0; i < wood.count; i++) {
              point.fromBufferAttribute(wood, i).applyMatrix4(matrix);
              expect(across(point.x, point.z)).toBeGreaterThan(0.4);
              if (point.y < 0.3)
                for (const { p, kind } of roads)
                  expect(
                    p
                      .slice(1)
                      .every((b, i) => gap(point.x, point.z, p[i]!, b) > pathWidth(kind) / 2),
                  ).toBeTrue();
            }
        }
      }
      return { start, end };
    });
    let coveredTo = 6.25;
    for (const { start, end } of crowns.sort((a, b) => a.start - b.start)) {
      expect(start - coveredTo).toBeLessThan(0.15);
      coveredTo = Math.max(end, coveredTo);
    }
    expect(coveredTo).toBeGreaterThan(68.75);
  }
  const [x, z] = offset(poetryWallFrame, 2, 1.45);
  const state = { ...initial(), x, z };
  for (let u = 2.125; u <= 84; u += 0.125)
    expect(footstep(state, ...offset(poetryWallFrame, u, 1.45))).toBeTrue();
  for (let u = 83.875; u >= 2; u -= 0.125)
    expect(footstep(state, ...offset(poetryWallFrame, u, 1.45))).toBeTrue();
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

test("the six fixed poetry wall views remain reachable", () => {
  if (!revisedGround) return;
  expect(views).toHaveLength(6);
  for (const {
    编号,
    站位XZ米: [x, z],
    飞行高度米,
  } of views)
    expect(allowed(x!, z!, 飞行高度米), 编号).toBeTrue();
});

test("only poses newly occupied by the gap trunks relocate on upgrade", () => {
  if (!revisedGround) return;
  expect(landscapeRevision).toBe(14);
  expect(poetryWallGapTrees).toHaveLength(6);
  for (const { x, z } of poetryWallGapTrees) {
    for (const altitude of [0, 2.25]) {
      const pose = {
        ...initial(),
        x,
        z,
        altitude,
        flying: altitude > 0,
        yaw: 1.21,
        pitch: -0.15,
        dusk: true,
        visited: ["gate", "lake"],
      };
      const save = { v: 1, layout: 6, landscape: entryWallsRevision, ...pose };
      expect(allowed(x, z, altitude)).toBeFalse();
      for (const libraryEntry of [undefined, libraryEntryRevision]) {
        const old = { ...save, libraryEntry };
        const restored = readSave(JSON.stringify(old))!;
        expect(restored).toEqual({ ...pose, x: restored.x, z: restored.z });
        expect(allowed(restored.x, restored.z, altitude)).toBeTrue();
        expect(Math.hypot(restored.x - x, restored.z - z)).toBeLessThan(1);
        const current = { ...old, landscape: landscapeRevision };
        expect(readSave(JSON.stringify(current))).toBeUndefined();
        expect(readSave(JSON.stringify({ ...current, ...restored }))).toEqual(restored);
      }
      const [roadX, roadZ] = line(470178201)[0]!;
      const nearby = { ...pose, x: roadX, z: roadZ };
      expect(readSave(JSON.stringify({ ...save, ...nearby }))).toEqual(nearby);
      const existing = poetryWallAddedTrees[0]!;
      expect(readSave(JSON.stringify({ ...save, x: existing.x, z: existing.z }))).toBeUndefined();
    }
  }
});
