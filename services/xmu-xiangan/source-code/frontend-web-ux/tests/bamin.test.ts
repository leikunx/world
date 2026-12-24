import { lingyunFork, waterLevels } from "../bamin-layout";
import { test, expect } from "bun:test";
import { Group, MeshStandardMaterial, Mesh, Box3 } from "three";
import {
  baminGarden,
  entrance,
  walks,
  shores,
  inGardenWater,
  onGardenPath,
  gardenTrees,
} from "../bamin";
import { elevation } from "../elevation";
import { extendCampus } from "../extension";
import { surface } from "../play";
import roads from "../roads.json";
import sites from "../sites.json";

test("Bamin shore polygons keep the peninsula and central meadow dry", () => {
  for (const [i, p] of shores.entries())
    for (const [x, z] of p) expect(elevation(x, z)).toBeCloseTo(waterLevels[i]);
  for (const [x, z] of [
    [110, -850],
    [202, -1000],
    [70, -974],
    [-40, -748],
    [103, -700],
  ])
    expect(inGardenWater(x, z)).toBe(true);
  for (const [x, z] of [[-24, -922], [10, -1110], [22, -815], [0, -994], entrance])
    expect(inGardenWater(x, z)).toBe(false);
  for (const { points } of roads)
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [u, v] = points[i];
      const count = Math.ceil(Math.hypot(u - a, v - b));
      for (let j = 0; j <= count; j++) {
        const x = a + ((u - a) * j) / count,
          z = b + ((v - b) * j) / count;
        if (inGardenWater(x, z)) throw Error("Road in water " + [x, z]);
      }
    }
});
test("Bamin path samples remain above land, clear of trees and sign", () => {
  const model = new Group();
  baminGarden(model);
  const sample = surface(model);
  for (const path of walks)
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [u, v] = path[i];
      const n = Math.ceil(Math.hypot(u - a, v - b) * 2);
      let prev = sample(a, b);
      for (let j = 0; j <= n; j++) {
        const x = a + ((u - a) * j) / n,
          z = b + ((v - b) * j) / n,
          h = sample(x, z);
        if (
          inGardenWater(x, z) ||
          h == null ||
          prev == null ||
          Math.abs(h - prev) > 0.6 ||
          Math.abs(h - elevation(x, z)) > 0.5
        )
          throw Error("Broken path " + [x, z, h, prev, elevation(x, z)]);
        prev = h;
      }
    }
  const trees = gardenTrees();
  expect(trees.length).toBeGreaterThan(400);
  for (const [x, z] of trees) {
    expect(inGardenWater(x, z)).toBe(false);
    expect(onGardenPath(x, z, 2)).toBe(false);
  }
  const sign = model.getObjectByName("BaminEntrance")!;
  const box = new Box3().setFromObject(sign);
  for (let x = box.min.x; x <= box.max.x; x += 0.25)
    for (let z = box.min.z; z <= box.max.z; z += 0.25) expect(onGardenPath(x, z)).toBe(false);
});
test("Bamin water rejects walking and the completed engineering tower clears the laboratory", () => {
  const model = new Group();
  let top = 0;
  extendCampus(
    model,
    () => new MeshStandardMaterial(),
    (site, g) => {
      if (site.id !== -3) return;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(min.x).toBeGreaterThan(site.x - site.w / 2);
      expect(max.x).toBeLessThan(site.x + site.w / 2);
      expect(min.z).toBeGreaterThan(site.z - site.d / 2);
      expect(max.z).toBeLessThan(site.z + site.d / 2);
      top = Math.max(top, max.y - elevation(site.x, site.z));
    },
  );
  expect(top).toBeCloseTo(49.25);
  const sample = surface(model);
  for (const [x, z] of [
    [110, -850],
    [202, -1000],
    [70, -974],
    [-40, -748],
    [103, -700],
  ])
    expect(sample(x, z)).toBeNull();
  for (const site of sites.filter((t) => [-3, -2, 390470, 384275].includes(t.id)))
    expect(inGardenWater(site.x, site.z)).toBe(false);
  for (let i = 0; i < shores.length; i++)
    expect((model.getObjectByName("BaminWater" + i) as Mesh).geometry.index!.count).toBe(
      (shores[i].length - 2) * 3,
    );
});

test("Bamin retains a raised north loop and a sloping peninsula between level banks", () => {
  expect(elevation(-74, -1199) - elevation(71, -798)).toBeGreaterThan(10);
  expect(elevation(22, -850) - waterLevels[0]).toBeGreaterThan(1);
  for (const path of walks) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i],
        len = Math.hypot(u - x, v - z);
      const count = Math.ceil(len);
      let h = elevation(x, z);
      for (let j = 1; j <= count; j++) {
        const next = elevation(x + ((u - x) * j) / count, z + ((v - z) * j) / count);
        expect((Math.abs(next - h) * count) / len).toBeLessThan(0.16);
        h = next;
      }
    }
  }
});

test("Lingyun approach reaches three branches with the inscription facing arrivals", () => {
  const branches = walks.filter((p) => p[0] === lingyunFork);
  expect(branches.length).toBe(3);
  const approach = walks.find((p) => p.at(-1) === lingyunFork)!;
  expect(approach.at(-2)![0]).toBeLessThan(lingyunFork[0]);
  expect(Math.hypot(entrance[0] - lingyunFork[0], entrance[1] - lingyunFork[1])).toBeLessThan(16);
  const group = new Group();
  baminGarden(group);
  const plaza = new Box3().setFromObject(group.getObjectByName("BaminForecourt")!);
  const marker = new Box3().setFromObject(group.getObjectByName("BaminEntrance")!);
  expect(marker.max.z).toBeLessThan(plaza.min.z);
  const facing = group.getObjectByName("BaminEntrance")!.rotation.y;
  expect(Math.sin(facing)).toBeLessThan(-0.5);
  expect(Math.cos(facing)).toBeGreaterThan(0.5);
});
