import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus, post } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import {
  distanceToSegment,
  edgeDistance,
  inside,
  map,
  type Outline,
} from "../src/pages/home/geography";
import { haiyunAlleyPaving } from "../src/pages/home/haiyun-alley-paving";
import { haiyunEastStops } from "../src/pages/home/haiyun-east-stops";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { haiyunSouthCourtOutline } from "../src/pages/home/haiyun-south-court";
import { haiyunSouthPaving } from "../src/pages/home/haiyun-south-paving";
import { haiyunSouthTrees, overHaiyunSouthTrees } from "../src/pages/home/haiyun-south-trees";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";

const anchors = [
  [1282, 583],
  [1318.5, 608.5],
  [1289.5, 652],
] as const;

test("Haiyun south has the same grounded canopy groups in both graphics tiers", () => {
  const walls = new Game();
  haiyunNeighbors(new Campus(new Scene(), walls));
  const worlds = [false, true].map((high) => {
    const game = new Game();
    const c = new Campus(new Scene(), game, high);
    c.place(2, 4, 0.6);
    c.base = 64;
    c.lot = "building";
    c.seed = 5813;
    c.rooftop = true;
    haiyunSouthTrees(c);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.seed, c.rooftop]).toEqual([
      2,
      4,
      0.6,
      64,
      "building",
      5813,
      true,
    ]);

    const crowns = c.bins.get(canopy)!;
    const stems = c.bins.get(post)!;
    expect(game.obstacles).toHaveLength(20);
    expect(crowns).toHaveLength(20 * 24);
    expect(stems).toHaveLength(20 * 9);
    for (const [i, { x, z, height, newFootprint }] of game.obstacles.entries()) {
      const trunk = stems[i * 9]!.matrix.elements;
      const grade = terrainHeight(x, z);
      expect([trunk[12], trunk[14]]).toEqual([x, z]);
      expect(trunk[13]! - trunk[5]! / 2).toBeLessThan(grade);
      expect(trunk[13]! - trunk[5]! / 2).toBeGreaterThan(grade - 0.25);
      expect(trunk[13]! + trunk[5]! / 2).toBeCloseTo(grade + height, 5);
      expect(newFootprint).toBe(true);
      expect(game.solid(x, z, 0.34)).toBe(true);
    }
    for (const [x, z] of anchors) {
      const i = game.obstacles.findIndex((p) => p.x === x && p.z === z);
      expect(i).toBeGreaterThanOrEqual(0);
      // At least the sloped planes project a foliage surface towards the flight view.
      expect(
        crowns
          .slice(i * 24, i * 24 + 24)
          .some(({ matrix }) => Math.abs(new Vector3(0, 0, 1).transformDirection(matrix).y) > 0.45),
      ).toBe(true);
    }

    const camera = new PerspectiveCamera(60, 16 / 9, 0.19, 2400);
    const yaw = -4.372374388298726;
    const pitch = 0.40478;
    for (const height of [44, 49, 55, 61, 70]) {
      const eye = height + 1.62;
      camera.position.set(1228, eye, 598.75);
      camera.lookAt(1228 + Math.sin(yaw), eye - Math.tan(pitch), 598.75 - Math.cos(yaw));
      camera.updateMatrixWorld();
      for (const [x, z] of anchors) {
        const i = game.obstacles.findIndex((p) => p.x === x && p.z === z);
        const visible = crowns.slice(i * 24, i * 24 + 24).some(({ matrix }) => {
          const position = new Vector3().setFromMatrixPosition(matrix);
          const screen = position.clone().project(camera);
          if (Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) >= 1)
            return false;
          const points = Math.ceil(camera.position.distanceTo(position));
          const ray = new Vector3();
          for (let sample = 1; sample < points; sample++) {
            ray.lerpVectors(camera.position, position, sample / points);
            if (walls.solid(ray.x, ray.z, 0.15, ray.y - terrainHeight(ray.x, ray.z))) return false;
          }
          return true;
        });
        expect(visible, `${x}, ${z} at ${height} m`).toBe(true);
      }
    }
    return { obstacles: game.obstacles, crowns: crowns.map(({ matrix }) => matrix.toArray()) };
  });
  expect(worlds[0]).toEqual(worlds[1]);
});

test("the new trunk collisions leave the alleys, entrance stops and court approaches clear", () => {
  const scene = new Scene();
  const game = new Game();
  const c = new Campus(scene, game, true);
  haiyunNeighbors(c);
  haiyunSouthPaving(c);
  haiyunAlleyPaving(c);
  const existing = new Game();
  existing.obstacles.push(...game.obstacles);
  const start = game.obstacles.length;
  haiyunSouthTrees(c);

  const rings = [haiyunSouthCourtOutline, ...(scene.userData.pavedAreas as Outline[])];
  for (const { x, z, w } of game.obstacles.slice(start)) {
    expect(existing.solid(x, z, 8, 0.01), `${x}, ${z}`).toBe(false);
    for (const ring of rings) {
      expect(inside(ring, x, z), `${x}, ${z}`).toBe(false);
      expect(edgeDistance(ring, x, z), `${x}, ${z}`).toBeGreaterThan(w / 2 + 0.34);
    }
    let minRoadEdge = Infinity;
    for (const [, width, bridge, line] of map.roads) {
      if (bridge) continue;
      for (let i = 1; i < line.length; i++)
        minRoadEdge = Math.min(
          minRoadEdge,
          distanceToSegment(x, z, line[i - 1]!, line[i]!) - width / 2,
        );
    }
    expect(minRoadEdge).toBeGreaterThan(w / 2 + 3);
  }
  for (const { id, walk } of haiyunEastStops)
    expect(game.solid(walk.x, walk.z, 0.34), id).toBe(false);

  const courtViews = [
    [1293.08, 603.74],
    [1292.98, 622.92],
    [1286.02, 635.9],
    [1293.86, 649.82],
    [1306.43, 617.72],
  ] as const;
  for (const [x, z] of courtViews) expect(game.solid(x, z, 0.34), `${x}, ${z}`).toBe(false);

  const paths = [
    [
      [1148.78, 567.47],
      [1153.89, 561.07],
      [1159.34, 558.09],
    ],
    [
      [1152.26, 533.25],
      [1155.05, 535.63],
      [1158.04, 528.77],
    ],
    [
      [1168.42, 543.25],
      [1170.23, 545.92],
    ],
    [
      [1184, 602],
      [1196.5, 600],
      [1202, 596],
      [1216.3, 595.4],
    ],
    [
      [1202, 596],
      [1198, 607],
      [1197.4, 618.4],
      [1195.5, 624.1],
      [1184.5, 625],
    ],
    [
      [1275, 566],
      [1284, 572],
      [1288, 582],
      [1293.08, 603.74],
    ],
    [
      [1227.22, 637.91],
      [1234, 637],
      [1255, 637],
      [1286.02, 635.9],
    ],
    [[1260, 652], [1264, 644], courtViews[2], courtViews[1], courtViews[4]],
    [courtViews[2], courtViews[3]],
  ] as const;
  for (const line of paths) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!;
      const [tx, tz] = line[i]!;
      const count = Math.ceil(Math.hypot(tx - x, tz - z) / 0.5);
      for (let j = 0; j <= count; j++) {
        const a = x + ((tx - x) * j) / count;
        const b = z + ((tz - z) * j) / count;
        expect(game.solid(a, b, 0.34), `${a}, ${b}`).toBe(existing.solid(a, b, 0.34));
      }
    }
  }
});

test("the local atlas exclusion follows the three anchors and preserves distant planting regions", () => {
  const game = new Game();
  haiyunSouthTrees(new Campus(new Scene(), game));
  for (const { x, z } of game.obstacles) expect(overHaiyunSouthTrees(x, z)).toBe(true);
  for (const [x, z] of anchors) expect(overHaiyunSouthTrees(x, z, 3)).toBe(true);
  expect(overHaiyunSouthTrees(1296.5, 623.2, 4)).toBe(false);
  expect(overHaiyunSouthTrees(1228, 598.75, 5)).toBe(false);
  expect(overHaiyunSouthTrees(1153.89, 561.07, 4)).toBe(false);
  expect(overHaiyunSouthTrees(1338, 591, 6)).toBe(false);
});

test("an older save on a new tree root resumes nearby with progress", () => {
  const game = new Game();
  haiyunSouthTrees(new Campus(new Scene(), game));
  const [x, z] = anchors[0];
  game.restore({ ...game.snapshot(), player: { x, z, yaw: 0.4 }, visited: [2, 6] });
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeLessThan(3);
  expect(game.snapshot().visited).toEqual([2, 6]);
});
