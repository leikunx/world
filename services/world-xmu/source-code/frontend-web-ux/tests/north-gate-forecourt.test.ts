import { expect, test } from "bun:test";
import {
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { Campus } from "../src/pages/home/campus";
import { campusGates } from "../src/pages/home/campus-gates";
import { northGate } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { distanceToSegment } from "../src/pages/home/geography";
import { extendNorthGateCrown } from "../src/pages/home/north-gate-forecourt";
import { surfaceRoads } from "../src/pages/home/paving";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";

const at = (u: number, v: number) => gatePoint(northGate, u, v);
const floor = terrainHeight(northGate.x, northGate.z);
function target(u: number, v: number, h: number) {
  const { x, z } = at(u, v);
  return new Vector3(x, floor + h, z);
}
const publicRoad = surfaceRoads.find(([id]) => id === 127162237)!;
const courtDrive = surfaceRoads.find(([id]) => id === -202)!;
const distanceFromRoad = (x: number, z: number, [, , , points]: (typeof surfaceRoads)[number]) =>
  Math.min(...points.slice(1).map((b, i) => distanceToSegment(x, z, points[i]!, b)));

function walkTo(game: Game, to: { x: number; z: number }) {
  const distance = () => Math.hypot(to.x - game.player.x, to.z - game.player.z);
  game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
  for (let i = 0; i < 700 && distance() > 0.11; i++) game.tick(1 / 60, 0, 1, false, false);
  expect(distance()).toBeLessThan(0.11);
}

for (const high of [false, true]) {
  test(`the north gate has paved waiting space off both drives (high=${high})`, () => {
    const scene = new Scene();
    const game = new Game();
    const c = new Campus(scene, game, high);
    campusGates(c);
    const aprons = scene.children.filter(
      (child): child is Mesh => child instanceof Mesh && !!child.geometry.getAttribute("survey"),
    );
    expect(aprons).toHaveLength(1);
    expect(scene.children.filter((child) => child.name === "HaiyunNorth")).toHaveLength(1);
    const apron = aprons[0]!;
    const positions = apron.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      expect(distanceFromRoad(x, z, publicRoad)).toBeGreaterThan(publicRoad[1] / 2 + 0.09);
    }
    expect(positions.count).toBeLessThan(2400);
    const ray = new Raycaster();
    const solid = (u: number, v: number, radius = 0.34) => {
      const { x, z } = at(u, v);
      return game.solid(x, z, radius);
    };
    for (const side of [-1, 1]) {
      const wait = at(side * 9.85, 6.65);
      expect(distanceFromRoad(wait.x, wait.z, publicRoad)).toBeGreaterThan(publicRoad[1] / 2 + 2.5);
      expect(distanceFromRoad(wait.x, wait.z, courtDrive)).toBeGreaterThan(courtDrive[1] / 2 + 5);
      for (let u = 5.06; u <= 12.3; u += 0.24) {
        for (const v of [5.67, 6.65, 7.65]) {
          const { x, z } = at(side * u, v);
          const y = terrainHeight(x, z);
          ray.set(new Vector3(x, y + 1, z), new Vector3(0, -1, 0));
          const hit = ray.intersectObject(apron)[0];
          expect(hit).toBeDefined();
          expect(hit!.point.y - y).toBeGreaterThan(0.061);
          expect(hit!.point.y - y).toBeLessThan(0.091);
          expect(solid(side * u, v)).toBeFalse();
        }
      }
      for (let v = -6; v <= 9.05; v += 0.18) expect(solid(side * 5.06, v)).toBeFalse();
      const state = {
        ...game.snapshot(),
        player: { ...wait, yaw: northGate.yaw },
        visited: [2, 6],
      };
      game.restore(state);
      expect(game.snapshot()).toEqual(state);
      const relocations = game.relocations;
      const junction = at(side * 5.06, 6.65);
      walkTo(game, junction);
      walkTo(game, at(side * 5.06, -5.1));
      walkTo(game, junction);
      walkTo(game, wait);
      expect(game.relocations).toBe(relocations);
    }
    for (let v = -8; v <= 10; v += 0.15)
      for (const u of [-0.9, 0, 0.9]) expect(solid(u, v, 1.05)).toBeFalse();
    for (let u = -20; u <= 20; u += 0.35)
      for (const v of [10.98, 12.31, 13.66]) expect(solid(u, v, 1.05)).toBeFalse();
  });

  test(`the wing trees frame the gate above its approaches (high=${high})`, () => {
    const scene = new Scene();
    const c = new Campus(scene, new Game(), high);
    c.place(northGate.x, northGate.z, northGate.yaw);
    c.base = 3.17;
    for (const u of [-10.44, 10.44]) extendNorthGateCrown(c, u, 2.47);
    expect(c.base).toBe(3.17);
    expect(c.game.obstacles).toHaveLength(0);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const meshes = Array.from(c.bins, ([geometry, stamps]) => {
      const mesh = new InstancedMesh(geometry, material, stamps.length);
      for (const [i, { matrix }] of stamps.entries()) mesh.setMatrixAt(i, matrix);
      return mesh;
    });
    const crowns = meshes.find(({ geometry }) => geometry === canopy)!;
    expect(crowns.count).toBe(24);
    const ray = new Raycaster();
    function aim(from: Vector3, to: Vector3) {
      const delta = to.clone().sub(from);
      ray.far = delta.length();
      ray.set(from, delta.normalize());
    }
    // Registered camera eyes 01, 02, 03 and 05. Sample just the new
    // growth against existing piers, sign and clear openings.
    for (const from of [
      new Vector3(909.208, 21.26, -239.914),
      new Vector3(903.155, 21.013, -235.148),
      new Vector3(908.398, 20.946, -247.932),
      new Vector3(911.978, 21.262, -236.771),
    ]) {
      for (const point of [
        target(-3.95, 0, 3.78),
        target(3.95, 0, 3.78),
        target(6.178, 0.362, 1.872),
        target(-5.06, -1, 1.62),
        target(0, -2, 1.62),
        target(5.06, -1, 1.62),
      ]) {
        aim(from, point);
        expect(ray.intersectObjects(meshes)).toHaveLength(0);
      }
    }
    for (const u of [-5.37, 6.1]) {
      aim(new Vector3(911.978, 21.262, -236.771), target(u, -1, 6.4));
      expect(
        ray.intersectObject(crowns).some(({ uv }) => Math.hypot(uv!.x - 0.5, uv!.y - 0.5) < 0.37),
      ).toBeTrue();
    }
    for (const u of [-5.06, 0, 5.06]) {
      aim(target(u, 9.66, 3.7), target(u, -8, 3.7));
      expect(ray.intersectObjects(meshes)).toHaveLength(0);
    }
    material.dispose();
  });
}
