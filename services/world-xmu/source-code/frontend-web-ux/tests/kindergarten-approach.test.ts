import { expect, test } from "bun:test";
import { Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { dananKindergarten, dananSite as authoredSite } from "../src/pages/home/danan-kindergarten";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { distanceToSegment, inside, map } from "../src/pages/home/geography";
import {
  dananKindergartenKey,
  dananSite,
  kindergartenApproach,
  kindergartenForecourt,
  kindergartenPoint,
  kindergartenSign,
  kindergartenStreet,
} from "../src/pages/home/kindergarten-approach";
import { kindergartenPath } from "../src/pages/home/kindergarten-path";
import { surfaceRoads } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import { walls } from "../src/pages/home/terrain";

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  for (const [id, height, outline] of map.buildings)
    if (id === 560033648 || outline.some(([x, z]) => Math.hypot(x + 534.35, z + 673.45) < 45))
      walls(game, outline, height);
  dananKindergarten(campus);
  return campus;
}

const target = kindergartenApproach(dananKindergartenKey)!;

test("Danan arrival faces the authored sign with a clear third-person boom", () => {
  expect(dananSite).toEqual(authoredSite);
  expect(kindergartenApproach("kindergarten")).toBeUndefined();
  const yaw = Math.atan2(
    kindergartenSign.x - kindergartenForecourt.x,
    kindergartenForecourt.z - kindergartenSign.z,
  );
  for (const aspect of [1360 / 800, 412 / 870]) {
    const { game } = district(aspect > 1);
    expect(game.walkTo(kindergartenForecourt, yaw + Math.PI, 0.025)).toBe(true);
    expect(game.player.x).toBeCloseTo(kindergartenForecourt.x, 4);
    expect(game.player.z).toBeCloseTo(kindergartenForecourt.z, 4);
    game.faceArrival(kindergartenSign, 0, target.pitch);
    const camera = new PerspectiveCamera(61, aspect, 0.12, 800);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 240; i++) {
      game.tick(1 / 60, 0, 0, false, false);
      follow(game, camera, chase, 1 / 60);
    }
    camera.updateMatrixWorld();
    expect(game.firstPerson || game.closeCamera).toBe(false);
    expect(game.view).toBeCloseTo(yaw, 3);
    expect(game.pitch).toBeCloseTo(target.pitch, 3);
    const boom = Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z);
    expect(boom).toBeGreaterThan(3);
    const signY = terrainHeight(dananSite[0], dananSite[1]) + 3.72;
    for (const side of [-2.955, 2.955]) {
      for (const dy of [-0.325, 0.325]) {
        const p = kindergartenPoint(side, 8.846);
        const projected = new Vector3(p.x, signY + dy, p.z).project(camera);
        expect(Math.abs(projected.x)).toBeLessThan(1);
        expect(Math.abs(projected.y)).toBeLessThan(0.92);
      }
    }
  }
});

test("the warm strip reaches the street through the original pillars at the terrain grade", () => {
  for (const high of [false, true]) {
    const campus = district(high);
    const { scene, game } = campus;
    const obstacles = game.obstacles.slice();
    const previous = scene.children.length;
    kindergartenPath(campus);
    expect(scene.children.length).toBe(previous + 1);
    expect(game.obstacles).toEqual(obstacles);
    const mesh = scene.children[previous]!;
    expect(mesh instanceof Mesh && mesh.receiveShadow).toBe(true);
    const position = (mesh as Mesh).geometry.getAttribute("position");
    expect(position.count).toBeLessThan(75);
    for (let i = 0; i < position.count; i++) {
      expect(position.getY(i) - terrainHeight(position.getX(i), position.getZ(i))).toBeCloseTo(
        0.074,
        4,
      );
    }
    const ring = scene.userData.pavedAreas.at(-1)!;
    for (let front = 14.1; front < 21.4; front += 0.1) {
      const { x, z } = kindergartenPoint(0, front);
      expect(inside(ring, x, z)).toBe(true);
      expect(game.solid(x, z, 0.68)).toBe(false);
    }
    const [, width, , road] = surfaceRoads.find(([id]) => id === 425103818)!;
    for (const [x, z] of ring.slice(1, 3)) {
      const edge = Math.min(...road.slice(1).map((p, i) => distanceToSegment(x, z, road[i]!, p)));
      expect(Math.abs(edge - width / 2)).toBeLessThan(0.1);
    }
    const wall = kindergartenPoint(7, 18.1);
    const post = kindergartenPoint(2.67, 18.1);
    expect(game.solid(wall.x, wall.z, 0.34)).toBe(true);
    expect(game.solid(post.x, post.z, 0.34)).toBe(true);
    expect(game.solid(kindergartenStreet.x, kindergartenStreet.z, 0.68)).toBe(false);
  }
});
