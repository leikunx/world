import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { furongArcades } from "../src/pages/home/furong-arcades";
import { furongHouse } from "../src/pages/home/furong-houses";
import { arcadeBays, furongHouses, gardenRail } from "../src/pages/home/furong-plan";
import { Game } from "../src/pages/home/game";
import { furongResidences } from "../src/pages/home/postcard-furong";
import { terrainHeight } from "../src/pages/home/relief";

const [x, z, axis, width, depth] = furongHouses[3];
const base = terrainHeight(x, z);
const front = depth / 2;

test("芙蓉4 · the shaded diffuser and the closed façade pane read as different materials", () => {
  const c = new Campus(new T.Scene(), new Game());
  c.base = base;
  furongHouse(c, 4);
  furongArcades(c, 4);
  const { count, bay } = arcadeBays(width);
  const fittings = c.bins.get(c.scene.userData.fittings)!;
  const diffusers = fittings.filter(
    ({ matrix }) => Math.abs(matrix.elements[13]! - (base + 3.968)) < 0.001,
  );
  expect(diffusers).toHaveLength(count - 1);
  expect(diffusers.every(({ color }) => color.r < 0.55 && color.g < 0.55)).toBe(true);
  const [geometry, panes] = [...c.bins].find(([shape]) => shape.name === "furong-four-entry-pane")!;
  expect(panes).toHaveLength(4 * count);
  expect(geometry.userData.finish.transparent).toBe(false);
  const meshes = panes.map(({ matrix }) => {
    const mesh = new T.Mesh(geometry, geometry.userData.finish);
    mesh.matrixWorld.copy(matrix);
    return mesh;
  });
  const u = 5.5 + 0.5 * bay + 0.22;
  const start = c.project(u, front - 1.13);
  const origin = new T.Vector3(start.x, base + 2.12, start.z);
  const ray = new T.Raycaster(origin, new T.Vector3(-Math.sin(axis), 0, -Math.cos(axis)), 0, 1.3);
  const hit = ray.intersectObjects(meshes)[0];
  expect(hit?.distance).toBeCloseTo(1.219, 3);
  const inside = c.project(u, front - 2.65);
  const door = c.project(0, front + 0.85);
  expect(c.game.solid(inside.x, inside.z, 0.34)).toBe(true);
  expect(c.game.solid(door.x, door.z, 0.34)).toBe(true);
  expect(c.game.solid(start.x, start.z, 0.34)).toBe(false);
});

test("芙蓉4 · plain foreground pickets keep the garden stair gaps clear", () => {
  const c = new Campus(new T.Scene(), new Game(), true);
  furongResidences(c);
  c.place(x, z, axis);
  const rail = gardenRail(4, width, front);
  const [low, high] = rail.spans[0];
  for (const side of [-1, 1]) {
    const fence = c.project((side * (low + high)) / 2, rail.z);
    expect(c.game.solid(fence.x, fence.z, 0.32)).toBe(true);
    for (const u of [rail.entry, rail.exit]) {
      const p = c.project(side * u, rail.z);
      expect(c.game.solid(p.x, p.z, 0.32)).toBe(false);
    }
  }
  const tips = [...c.bins.values()].flat().filter(({ matrix, color }) => {
    if (color.getHexString() !== "d0a451") return false;
    const [px, py, pz] = matrix.elements.slice(12, 15) as [number, number, number];
    const v = (px - x) * Math.sin(axis) + (pz - z) * Math.cos(axis);
    return Math.abs(v - rail.z) < 0.05 && Math.abs(py - base - 1.33) < 0.05;
  });
  expect(tips).toHaveLength(0);
});
