import { expect, test } from "bun:test";
import { Box3, InstancedMesh, Matrix4, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildings } from "../src/pages/home/architecture";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { perimeter } from "../src/pages/home/perimeter";
import { bayWidth, frontagePlan, publicPorch } from "../src/pages/home/porch-plan";

const archived = { x: -591.67, z: -544.85, yaw: -2.2739125 };
const sillCentre = { x: -591.31403, z: -544.59698 };

function district(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  buildings(c);
  perimeter(c);
  return c;
}

function walk(game: Game, goal: Point) {
  for (let i = 0; i < 300 && distance(game.player, goal) > 0.12; i++) {
    game.view = Math.atan2(goal.x - game.player.x, game.player.z - goal.z);
    game.tick(1 / 60, 0, 1, false, false);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  }
  expect(distance(game.player, goal)).toBeLessThanOrEqual(0.12);
}

test("Fengting 5 window collision follows the graded sill", async () => {
  const { game } = district(true);
  const sill = game.obstacles.find((b) => b.newFootprint && distance(b, sillCentre) < 0.005)!;
  expect(sill?.outline).toHaveLength(4);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld();
  const matrix = new Matrix4();
  const point = new Vector3();
  const meshes: { bounds: Box3; world: Matrix4 }[] = [];
  scene.traverse((node) => {
    if (!(node instanceof InstancedMesh)) return;
    for (let i = 0; i < node.count; i++) {
      node.getMatrixAt(i, matrix).premultiply(node.matrixWorld);
      point.setFromMatrixPosition(matrix);
      if (distance(point, sillCentre) > 0.005 || Math.abs(point.y - 17.917) > 0.005) continue;
      node.geometry.computeBoundingBox();
      meshes.push({ bounds: node.geometry.boundingBox!, world: matrix.clone() });
    }
  });
  expect(meshes).toHaveLength(1);
  const { bounds, world } = meshes[0]!;
  expect(sill.wallTop).toBeCloseTo(bounds.clone().applyMatrix4(world).max.y, 2);
  for (const x of [bounds.min.x, bounds.max.x])
    for (const z of [bounds.min.z, bounds.max.z]) {
      point.set(x, bounds.max.y, z).applyMatrix4(world);
      expect(sill.outline!.some(([px, pz]) => distance({ x: px, z: pz }, point) < 0.003)).toBe(
        true,
      );
    }
});

test.each([false, true])(
  "Fengting 5 keeps both porch approaches and restores the old window pose · high=%s",
  (high) => {
    const c = district(high);
    const { game } = c;
    const start = { x: -590.21, z: -546.03 };
    expect(game.walkTo(start, archived.yaw)).toBe(true);
    for (let i = 0; i < 102; i++) game.tick(1 / 60, 0, 1, false, false);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect(distance(game.player, archived)).toBeGreaterThan(0.5);
    expect(distance(game.player, archived)).toBeLessThan(1);
    expect(game.solid(archived.x, archived.z, 0.34)).toBe(true);
    game.restore({ ...game.snapshot(), player: archived, view: archived.yaw, visited: [0] });
    expect(distance(game.player, archived)).toBeLessThan(1.25);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect(game.visited.has(0)).toBe(true);

    const [id, , outline] = map.buildings.find(([id]) => id === 560033657)!;
    const face = frontagePlan(outline, bayWidth(id), id)[3]!;
    const door = publicPorch(id, face)!;
    c.place(face.x, face.z, face.yaw);
    for (const side of [-1, 1]) {
      const lane = c.project(door + side * 4.2, 3.5);
      const toe = c.project(door, 3.5);
      expect(game.walkTo(lane, -face.yaw)).toBe(true);
      walk(game, toe);
      walk(game, c.project(door, 1.05));
      expect(game.footSupport).toBeDefined();
      walk(game, toe);
      walk(game, lane);
    }
  },
);
