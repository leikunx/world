import { expect, test } from "bun:test";
import { Frustum, InstancedMesh, Matrix4, PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus, post } from "../src/pages/home/campus";
import { distanceDetail } from "../src/pages/home/distance-detail";
import { Game } from "../src/pages/home/game";
import { distanceToSegment, inside, map, type Outline } from "../src/pages/home/geography";
import { haiyunEastPaths } from "../src/pages/home/haiyun-east-paths";
import { haiyunEastPaving } from "../src/pages/home/haiyun-east-paving";
import { haiyunEastStops } from "../src/pages/home/haiyun-east-stops";
import { haiyunEastTrees, overHaiyunEastTrees } from "../src/pages/home/haiyun-east-trees";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";

test("both graphics tiers pack the same planted centres and retain the canopies at flight height", () => {
  const context = { beginPath() {}, ellipse() {}, fill() {} };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => ({ getContext: () => context }) },
    configurable: true,
  });
  const roots = [];
  const crowns = [];
  try {
    for (const high of [false, true]) {
      const scene = new Scene();
      const game = new Game();
      const c = Campus.forWorld(scene, game, high);
      c.place(13, 24, 0.42);
      c.base = 99;
      c.seed = 521;
      c.lot = "previous building";
      c.finishKey = "previous finish";
      c.rooftop = true;
      haiyunEastTrees(c);
      expect([c.ox, c.oz, c.axis, c.base, c.seed, c.lot, c.finishKey, c.rooftop]).toEqual([
        13,
        24,
        0.42,
        99,
        521,
        "previous building",
        "previous finish",
        true,
      ]);
      c.flush();
      const batches = scene.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh);
      const foliage = batches.filter((o) => o.geometry === canopy);
      const trunks = batches.filter((o) => o.geometry === post);
      expect(foliage).toHaveLength(1);
      expect(trunks).toHaveLength(1);
      expect(foliage[0]!.count).toBe(26 * 24);
      expect(trunks[0]!.count).toBe(26 * 9);
      expect(game.obstacles).toHaveLength(26);
      for (const [index, { x, z, height, newFootprint }] of game.obstacles.entries()) {
        const elements = new Matrix4();
        trunks[0]!.getMatrixAt(index * 9, elements);
        const translation = new Vector3().setFromMatrixPosition(elements);
        const trunkBase = translation.y - elements.elements[5]! / 2;
        const grade = terrainHeight(x, z);
        expect([translation.x, translation.z]).toEqual([x, z]);
        expect(trunkBase).toBeLessThan(grade);
        expect(trunkBase).toBeGreaterThan(grade - 0.25);
        expect(translation.y + elements.elements[5]! / 2).toBeCloseTo(grade + height, 5);
        expect(newFootprint).toBe(true);
        expect(game.solid(x, z, 0.34)).toBe(true);
      }
      const camera = new PerspectiveCamera(60, 1, 0.1, 1500);
      const frustum = new Frustum();
      const detail = distanceDetail();
      const batch = foliage[0]!;
      detail.add(batch);
      for (const offset of [1.68, 30, 60, 92, 133, 350]) {
        camera.position.set(1249, terrainHeight(1249, 461) + offset, 461 + (offset < 30 ? 18 : 2));
        camera.lookAt(1249, terrainHeight(1249, 451) + 5, 451);
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(
          new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        );
        detail.update(camera, 800);
        expect(batch.visible && batch.intersectsFrustum(frustum)).toBe(true);
        expect(batch.count).toBe(26 * 24);
      }
      roots.push(game.obstacles);
      crowns.push(batch.instanceMatrix.array);
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  expect(roots[0]).toEqual(roots[1]);
  expect(crowns[0]).toEqual(crowns[1]);
});

test("the local groves keep surveyed building approaches and existing paths clear", () => {
  const scene = new Scene();
  const game = new Game();
  const c = new Campus(scene, game, true);
  haiyunNeighbors(c);
  haiyunEastPaving(c);
  haiyunEastPaths(c);
  const existing = new Game();
  existing.obstacles.push(...game.obstacles);
  const start = game.obstacles.length;
  haiyunEastTrees(c);

  for (const { x, z, w } of game.obstacles.slice(start)) {
    expect(existing.solid(x, z, 8, 0.01), `${x}, ${z}`).toBe(false);
    for (const ring of scene.userData.pavedAreas as Outline[])
      expect(inside(ring, x, z), `${x}, ${z}`).toBe(false);
    let roadClearance = Infinity;
    for (const [, width, bridge, line] of map.roads) {
      if (bridge) continue;
      for (let i = 1; i < line.length; i++)
        roadClearance = Math.min(
          roadClearance,
          distanceToSegment(x, z, line[i - 1]!, line[i]!) - width / 2,
        );
    }
    expect(roadClearance).toBeGreaterThan(w / 2 + 0.34);
  }

  for (const { id, walk } of haiyunEastStops)
    expect(game.solid(walk.x, walk.z, 0.34), id).toBe(false);

  const approaches = [
    [
      [1154.81, 401.69],
      [1160.24, 401.04],
      [1156.4, 403.15],
    ],
    [
      [1231.85, 398.55],
      [1241, 401.8],
      [1241.25, 412.8],
      [1244.4, 416.4],
      [1251.32, 416.89],
    ],
    [
      [1231.85, 398.55],
      [1212, 400],
      [1211.25, 412],
      [1210.8, 424],
      [1211.8, 432],
      [1201, 442],
      [1181, 449.5],
      [1175.5, 451.5],
      [1166.96, 459.72],
    ],
    [
      [1181, 449.5],
      [1184, 452],
      [1187, 460],
      [1193, 470],
      [1197, 473],
    ],
    [
      [1217, 478.8],
      [1217, 503],
      [1220, 515],
      [1227.5, 522],
      [1232, 525],
      [1244, 530],
      [1256, 533],
      [1270, 536],
      [1286, 538],
      [1296.5, 537.5],
    ],
    [
      [1227.5, 522],
      [1229.2, 514.35],
    ],
    [
      [1244, 530],
      [1249.26, 526.85],
    ],
    [
      [1270, 536],
      [1263.77, 529.28],
    ],
    [
      [1286, 538],
      [1283.02, 534.24],
    ],
  ] as const;
  for (const line of approaches) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!;
      const [tx, tz] = line[i]!;
      const count = Math.ceil(Math.hypot(tx - x, tz - z) / 0.5);
      for (let j = 0; j <= count; j++) {
        const a = x + ((tx - x) * j) / count;
        const b = z + ((tz - z) * j) / count;
        expect(game.solid(a, b, 0.34), `${a}, ${b}`).toBe(false);
      }
    }
  }
});

test("the atlas mask follows the groves and leaves the open apron and eastern approach", () => {
  const game = new Game();
  haiyunEastTrees(new Campus(new Scene(), game));
  for (const { x, z } of game.obstacles) expect(overHaiyunEastTrees(x, z)).toBe(true);
  expect(overHaiyunEastTrees(1212, 433)).toBe(false);
  expect(overHaiyunEastTrees(1212, 433, 2)).toBe(true);
  expect(overHaiyunEastTrees(1226, 417, 5)).toBe(false);
  expect(overHaiyunEastTrees(1251.32, 416.89, 5)).toBe(false);
  expect(overHaiyunEastTrees(1283.02, 534.24, 5)).toBe(false);
  expect(overHaiyunEastTrees(1311.64, 505.83, 5)).toBe(false);
});

test("a save on a newly planted trunk resumes on nearby ground and retains progress", () => {
  const game = new Game();
  haiyunEastTrees(new Campus(new Scene(), game));
  const [tree] = game.obstacles;
  const { x, z } = tree!;
  game.restore({ ...game.snapshot(), player: { x, z, yaw: 0.6 }, visited: [2, 6] });
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeLessThan(3);
  expect(game.snapshot().visited).toEqual([2, 6]);
});
