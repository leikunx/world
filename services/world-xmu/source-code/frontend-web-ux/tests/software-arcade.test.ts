import { expect, test } from "bun:test";
import { Mesh, MeshPhongMaterial, PlaneGeometry, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { softwareArcade, softwareArcadePoint } from "../src/pages/home/software-arcade";
import { softwarePark } from "../src/pages/home/software-park";

function district(high: boolean, localSurvey = false) {
  const c = new Campus(new Scene(), new Game(), high);
  c.sign = () => {};
  c.scene.userData.localSurvey = localSurvey;
  softwarePark(c);
  c.scene.updateMatrixWorld(true);
  return c;
}

for (const high of [false, true]) {
  test(`${high ? "high" : "low"} graphics let the player walk into the park arcade and back out`, () => {
    const { game } = district(high);
    const [x, z] = softwareArcadePoint(8.3, 45.3);
    const yaw = -softwareArcade.yaw;
    game.restore({ ...game.snapshot(), player: { x, z, yaw }, view: yaw });
    function walk(u: number, v: number) {
      const [x, z] = softwareArcadePoint(u, v);
      for (let frame = 0; frame < 360; frame++) {
        const dx = x - game.player.x;
        const dz = z - game.player.z;
        if (Math.hypot(dx, dz) < 0.12) break;
        game.view = Math.atan2(dx, -dz);
        game.tick(1 / 60, 0, 1, false, false);
        expect(game.walkingOnGround).toBe(true);
        expect(game.height - terrainHeight(game.player.x, game.player.z)).toBeCloseTo(0, 2);
      }
      return Math.hypot(x - game.player.x, z - game.player.z);
    }
    expect(walk(8.3, 41.75)).toBeLessThan(0.14);
    expect(walk(8.3, 38.9)).toBeGreaterThan(1);
    expect(walk(8.3, 41.75)).toBeLessThan(0.14);
    expect(walk(-9.05, 41.75)).toBeLessThan(0.14);
    expect(walk(-9.05, 36.5)).toBeLessThan(0.14);
    expect(walk(-6.8, 36.5)).toBeGreaterThan(0.8);
    expect(walk(-9.05, 36.5)).toBeLessThan(0.14);
    expect(walk(-9.05, 45.3)).toBeLessThan(0.14);
  });

  test(`${high ? "high" : "low"} graphics keep a sloping forecourt below the original building`, () => {
    const { bins, game, scene } = district(high);
    const floor = scene.children.filter((child) => child instanceof Mesh && child.userData.ground);
    for (const [u, v] of [
      [8.3, 46],
      [8.3, 41.75],
      [-9.05, 41.75],
      [-9.05, 36.5],
      [-12, 36.5],
    ]) {
      const [x, z] = softwareArcadePoint(u!, v!);
      const ground = terrainHeight(x, z);
      const ray = new Raycaster(new Vector3(x, ground + 1, z), new Vector3(0, -1, 0), 0, 2);
      expect(ray.intersectObjects(floor)[0]!.point.y - ground).toBeCloseTo(0.038, 3);
      expect(game.solid(x, z, 0.34)).toBe(false);
    }
    for (const [u, v] of [
      [0, 43.15],
      [10.7, 43.15],
      [-10.7, 35.03],
      [0, 39.5],
      [-7.38, 36.5],
      [0, 0],
    ]) {
      const [x, z] = softwareArcadePoint(u!, v!);
      expect(game.solid(x, z, 0.34)).toBe(true);
    }
    const [x, z] = softwareArcadePoint(8.3, 41.75);
    const canopyHeight = terrainHeight(softwareArcade.x, softwareArcade.z) + softwareArcade.ceiling;
    const clearance = canopyHeight - terrainHeight(x, z);
    expect(clearance).toBeGreaterThan(3.5);
    expect(game.solid(x, z, 0.34, clearance - 0.1)).toBe(false);
    expect(game.solid(x, z, 0.34, clearance + 0.1)).toBe(true);

    const panes = [...bins].filter(
      ([geometry]) =>
        geometry instanceof PlaneGeometry && geometry.userData.finish instanceof MeshPhongMaterial,
    );
    expect(panes).toHaveLength(1);
    const [geometry, pieces] = panes[0]!;
    const finish = geometry.userData.finish as MeshPhongMaterial;
    expect(finish.transparent).toBe(true);
    expect(finish.opacity).toBeLessThan(0.6);
    expect(finish.depthWrite).toBe(false);
    const glazing = pieces.map(({ matrix }) => {
      const mesh = new Mesh(geometry, finish);
      mesh.matrixWorld.copy(matrix);
      return mesh;
    });
    const y = terrainHeight(x, z) + 1.65;
    const direction = new Vector3(-Math.sin(softwareArcade.yaw), 0, -Math.cos(softwareArcade.yaw));
    const hit = new Raycaster(new Vector3(x, y, z), direction, 0, 5).intersectObjects(glazing)[0]!;
    expect(hit.distance).toBeCloseTo(41.75 - softwareArcade.back, 4);
  });
}

test("the saved-position frame retains the upper wing and the open bay", () => {
  const runtime = district(false);
  const saved = district(false, true);
  const height = softwareArcade.floors * 3.55 - softwareArcade.ceiling;
  const fullUpper = (c: Campus) =>
    [...c.bins.values()].flat().some(({ matrix }) => {
      const size = new Vector3().setFromMatrixScale(matrix);
      return (
        Math.abs(size.x - softwareArcade.width) < 0.001 &&
        Math.abs(size.y - height) < 0.001 &&
        Math.abs(size.z - softwareArcade.depth) < 0.001
      );
    });
  expect(fullUpper(saved)).toBe(true);
  expect(fullUpper(runtime)).toBe(false);
  const [x, z] = softwareArcadePoint(8.3, 41.75);
  expect(saved.game.solid(x, z, 0.34)).toBe(false);
});
