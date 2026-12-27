import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { distanceToSegment, inside, map } from "../src/pages/home/geography";
import { livingDistrict } from "../src/pages/home/living";
import { qinyeFrame } from "../src/pages/home/qinye-front";
import {
  qinyeChairs,
  qinyeSeatRoad,
  qinyeSeatRoute,
  qinyeTables,
} from "../src/pages/home/qinye-gallery-plan";
import { createQinyeSeating, findQinyeChair } from "../src/pages/home/qinye-seat";
import { terrainHeight } from "../src/pages/home/relief";

const chair = qinyeChairs[0]!;

function exterior(high: boolean) {
  const game = new Game();
  const campus = new Campus(new T.Scene(), game, high);
  livingDistrict(campus);
  campus.place(...qinyeFrame);
  return { campus, game };
}

function walk(game: Game, to: Point) {
  const relocations = game.relocations;
  for (let frame = 0; frame < 300 && distance(game.player, to) > 0.035; frame++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    const y = game.height;
    game.tick(1 / 60, 0, Math.min(1, distance(game.player, to) * 3), false, false);
    expect(Math.abs(game.height - y)).toBeLessThan(0.245);
  }
  expect(distance(game.player, to)).toBeLessThan(0.035);
  expect(game.relocations).toBe(relocations);
}

for (const high of [false, true]) {
  test(`勤业餐厅 · road, bench, saved aisle and return · ${high ? "high" : "low"}`, () => {
    const { game } = exterior(high);
    const road = map.roads.find(([id]) => id === 167145465)![3];
    expect(
      Math.min(
        ...road
          .slice(1)
          .map((p, i) => distanceToSegment(qinyeSeatRoad.x, qinyeSeatRoad.z, road[i]!, p)),
      ),
    ).toBeLessThan(0.002);
    expect(game.walkTo(qinyeSeatRoad, 0)).toBe(true);
    expect(findQinyeChair(game, qinyeChairs)).toBeUndefined();

    for (const point of [...qinyeSeatRoute, chair.approach]) walk(game, point);
    expect(game.height).toBeCloseTo(chair.y, 5);
    expect(game.walks?.sample(chair.x, chair.z)?.y).toBeCloseTo(chair.y, 5);
    expect(game.clearFootstep(chair.x, chair.z)).toBe(false);
    expect(findQinyeChair(game, qinyeChairs)).toBe(chair);

    const aisle = { ...game.player };
    const seating = createQinyeSeating(game, qinyeChairs);
    expect(seating.enter()).toBe(true);
    expect(game.player).toMatchObject({ x: chair.x, z: chair.z, yaw: chair.yaw });
    expect(game.snapshot().player).toEqual(aisle);
    const restored = exterior(high).game;
    restored.restore(game.snapshot());
    expect(restored.player).toEqual(aisle);
    expect(restored.height).toBeCloseTo(chair.y, 5);
    expect(restored.seated).toBe(false);

    expect(seating.leave()).toBe(true);
    expect(game.player).toEqual(aisle);
    for (const point of [...qinyeSeatRoute].reverse()) walk(game, point);
    walk(game, qinyeSeatRoad);
    expect(game.height).toBeCloseTo(terrainHeight(qinyeSeatRoad.x, qinyeSeatRoad.z), 2);
  });
}

test("勤业餐厅 · gallery columns, recessed glass and retained enclosure", () => {
  const { campus, game } = exterior(true);
  const y = chair.y;
  const blocked = (u: number, v: number) => {
    const { x, z } = campus.project(u, v);
    return game.walks!.blocked(x, z, y + 0.04, y + 1.78, 0.34);
  };
  expect(blocked(-5.61, 16.12)).toBe(true);
  expect(blocked(-4.15, 13.07)).toBe(true);
  expect(blocked(0, 13.66)).toBe(true);
  for (const bay of [27, 30, 33]) {
    const a = ((bay + 0.5) * Math.PI) / 18;
    expect(blocked(20.22 * Math.sin(a), 15.91 * Math.cos(a))).toBe(true);
    expect(blocked(14.74 * Math.sin(a), 11.48 * Math.cos(a))).toBe(true);
  }
  for (const [u, v] of [
    [0, 0],
    [-18.4, -2.2],
    [15, 6],
    [0, -15],
  ] as const) {
    const { x, z } = campus.project(u, v);
    expect(game.solid(x, z, 0.34)).toBe(true);
  }
  const { x, z } = qinyeSeatRoute[1];
  expect(game.solid(x, z, 0.34)).toBe(false);
  expect(game.walks!.blocked(x, z, y + 0.04, y + 1.78, 0.34)).toBe(false);
});

test("勤业餐厅 · a legacy save beside the newly solid pillar stays on site", () => {
  const { campus, game } = exterior(true);
  const oldPoint = campus.project(-6.25, 16.52);
  const snapshot = game.snapshot();
  snapshot.player = { ...oldPoint, yaw: 0.4 };
  expect(game.solid(oldPoint.x, oldPoint.z, 0.34)).toBe(false);
  expect(game.clearFootstep(oldPoint.x, oldPoint.z)).toBe(false);
  game.restore(snapshot);
  expect(distance(game.player, oldPoint)).toBeLessThan(1);
  expect(game.clearFootstep(game.player.x, game.player.z)).toBe(true);
});

test("勤业餐厅 · loaded floor and white furniture match gallery contact heights", async () => {
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../public/assets/siming.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  gradeBuildings(scene);
  const originals: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  const origin = new T.Vector3(qinyeFrame[0], 0, qinyeFrame[1]);
  const center = new T.Vector3();
  const material = new T.MeshBasicMaterial();
  scene.traverse((batch) => {
    if (!(batch instanceof T.InstancedMesh)) return;
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix);
      center.setFromMatrixPosition(matrix);
      if (Math.hypot(center.x - origin.x, center.z - origin.z) > 26) continue;
      const model = new T.Mesh(batch.geometry, material);
      model.matrixWorld.copy(matrix);
      originals.push(model);
    }
  });

  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.14);
  function floor(point: Point, top: number, meshes: T.Object3D[]) {
    ray.ray.origin.set(point.x, top + 0.07, point.z);
    const hit = ray.intersectObjects(meshes, false)[0];
    expect(hit?.point.y).toBeCloseTo(top, 2);
  }
  for (const high of [false, true]) {
    const { campus } = exterior(high);
    const { u, v } = qinyeTables[0]!;
    floor(chair.approach, chair.y, originals);
    floor(chair, chair.seatY, originals);
    floor(campus.project(u, v), chair.y + 0.8, originals);
    const road = qinyeSeatRoute[0];
    const paving = campus.scene.children.filter((mesh) => mesh.userData.ground);
    floor(road, terrainHeight(road.x, road.z) + 0.014, paving);
    if (high) {
      expect(
        campus.scene.userData.pavedAreas.some((ring: [number, number][]) =>
          inside(ring, road.x, road.z),
        ),
      ).toBe(true);
    }
  }
});
