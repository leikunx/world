import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { libraryFrame, libraryPoint, libraryLocal } from "../src/pages/home/library-frame";
import { libraryForecourt } from "../src/pages/home/library-forecourt";
import {
  library,
  libraryId,
  libraryProfile,
  libraryObstacle,
} from "../src/pages/home/library-steps";
import { terrainHeight } from "../src/pages/home/relief";

function entrance() {
  const game = new Game();
  const [, height, outline] = map.buildings.find(([id]) => id === libraryId)!;
  game.obstacles.push(libraryObstacle(outline, height));
  const campus = new Campus(new T.Scene(), game);
  libraryForecourt(campus);
  return campus;
}

test("the approach, both flights and the landing support the player at the drawn height", async () => {
  const { scene, game, bins } = entrance();
  // Use the real transforms without creating browser-only foliage textures.
  const material = new T.MeshBasicMaterial();
  for (const [geometry, items] of bins) {
    const batch = new T.InstancedMesh(geometry, material, items.length);
    items.forEach(({ matrix }, i) => batch.setMatrixAt(i, matrix));
    scene.add(batch);
  }
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: buildings } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(buildings);
  // Isolate the existing GLB and live instances near the treads once. Raycasting
  // the full set of campus buildings at every foot sample would dominate the test.
  const pieces: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  const box = new T.Box3();
  const flight = new T.Box3(new T.Vector3(-3, 10, -0.4), new T.Vector3(3, 16, 15)).applyMatrix4(
    new T.Matrix4().makeRotationY(library.yaw).setPosition(library.x, 0, library.z),
  );
  for (const root of [buildings, scene]) {
    root.traverse((part) => {
      if (!(part instanceof T.InstancedMesh)) {
        if (part instanceof T.Mesh) pieces.push(part);
        return;
      }
      part.geometry.computeBoundingBox();
      for (let i = 0; i < part.count; i++) {
        part.getMatrixAt(i, matrix);
        if (!box.copy(part.geometry.boundingBox!).applyMatrix4(matrix).intersectsBox(flight))
          continue;
        const piece = new T.Mesh(part.geometry, part.material);
        piece.matrixWorld.copy(matrix);
        pieces.push(piece);
      }
    });
  }
  scene.updateMatrixWorld();
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const { steps: librarySteps } = libraryProfile();
  expect(librarySteps).toHaveLength(25);
  for (const u of [-1.55, 0, 1.55]) {
    const check = (v: number, tolerance: number) => {
      const { x, z } = libraryPoint(u, v);
      Object.assign(game.player, { x, z });
      expect(game.solid(x, z, 0.34)).toBe(false);
      ray.ray.origin.set(x, 16.4, z);
      const hit = ray.intersectObjects(pieces, false)[0];
      expect(hit).toBeDefined();
      expect(Math.abs(hit!.point.y - game.height)).toBeLessThan(tolerance);
    };
    check(13.04, 0.04);
    let last = game.height;
    for (const step of librarySteps) {
      check(step.front - 0.055, 0.006);
      expect(game.height - last).toBeGreaterThan(0);
      expect(game.height - last).toBeLessThan(0.21);
      last = game.height;
      check(step.front - step.run + 0.055, 0.006);
    }
    check(2.6, 0.006);
    check(-0.3, 0.006);
  }
});

test("pedestrians reach the recessed doors, stay out of the wings and can return to the road", () => {
  const { game } = entrance();
  for (const u of [-2, 0, 2]) {
    expect(game.teleport(libraryPoint(u, 18), -library.yaw)).toBe(true);
    // Walking slows on the rise. Keep walking against the door briefly
    // to check that the new opening cannot be used to enter the building.
    for (let i = 0; i < 390; i++) game.tick(1 / 60, 0, 1, false, false);
    const door = libraryLocal(game.player.x, game.player.z);
    expect(door.u).toBeCloseTo(u, 3);
    expect(door.v).toBeLessThan(-0.2);
    expect(door.v).toBeGreaterThanOrEqual(-0.35);
    expect(game.height).toBeCloseTo(library.base + 2, 3);
    const resumed = entrance().game;
    resumed.restore(game.snapshot());
    expect(resumed.height).toBeCloseTo(game.height, 3);
    for (let i = 0; i < 300; i++) game.tick(1 / 60, 0, -1, false, false);
    expect(libraryLocal(game.player.x, game.player.z).v).toBeGreaterThan(17);
    expect(game.height).toBeCloseTo(terrainHeight(game.player.x, game.player.z), 4);
  }
  function blocked(u: number, v: number, radius = 0.34) {
    const { x, z } = libraryPoint(u, v);
    return game.solid(x, z, radius);
  }
  for (const side of [-1, 1]) {
    expect(blocked(2.95 * side, 1)).toBe(true);
    expect(blocked(9.1 * side, 11)).toBe(true);
  }
  game.driving = true;
  expect(blocked(0, 13, 1.05)).toBe(true);
  expect(blocked(0, 18, 1.05)).toBe(false);
  // The gate road follows the long segment of way 155906971.
  for (let i = 0; i <= 20; i++)
    expect(game.solid(-751.7 - 0.79 * i, -473.1 + 1.76 * i, 1.05)).toBe(false);
});

test("old saves on the new planters and steps keep their nearby position and discoveries", () => {
  for (const parked of [false, true]) {
    const { game } = entrance();
    const saved = game.snapshot();
    saved.visited = [1, 3];
    saved.player = { ...libraryPoint(0, 21), yaw: -libraryFrame.yaw };
    const old = parked ? saved.car : saved.player;
    Object.assign(old, { ...libraryPoint(parked ? 0 : 9.1, 11), yaw: -libraryFrame.yaw });
    game.driving = parked;
    expect(game.solid(old.x, old.z, parked ? 1.05 : 0.34)).toBe(true);
    game.restore(saved);
    expect([...game.visited]).toEqual([1, 3]);
    const current = parked ? game.car : game.player;
    expect(Math.hypot(current.x - old.x, current.z - old.z)).toBeLessThan(10);
    if (parked) expect(game.player).toEqual(saved.player);
    game.driving = parked;
    expect(game.solid(current.x, current.z, parked ? 1.05 : 0.34)).toBe(false);
  }
});

test("the south lawn stays open up to the long windows, west joint and angled tower", () => {
  const { game } = entrance();
  // Outer faces measured on the fixed plinth, the angled return and the
  // right tower viewed from the lawn. Include both ends of the old entrance.
  for (const [x, face] of [
    [-874.3, -453.245],
    [-873, -453.245],
    [-864, -453.245],
    [-834, -453.245],
    [-815, -453.245],
    [-812, -452.96],
    [-808, -451.4],
    [-805, -450.02],
    [-795, -446.11],
  ] as const) {
    expect(game.solid(x, face + 0.55, 0.34)).toBe(false);
    expect(game.solid(x, face + 0.16, 0.34)).toBe(true);
  }
  // Follow the original entrance axis. The character must be able to
  // stand on the former threshold and then back out across the lawn.
  expect(game.teleport({ x: -834, z: -433.3 }, 0)).toBe(true);
  for (let i = 0; i < 390; i++) game.tick(1 / 60, 0, 1, false, false);
  expect(game.player.z).toBeGreaterThanOrEqual(-452.91);
  expect(game.player.z).toBeLessThan(-452.8);
  for (let i = 0; i < 360; i++) game.tick(1 / 60, 0, -1, false, false);
  expect(game.player.z).toBeGreaterThan(-434);
});

test("the old south threshold and lawn keep their saves while a wall save recovers locally", () => {
  for (const z of [-454, -448.28, -433.3]) {
    const { game } = entrance();
    const saved = game.snapshot();
    saved.visited = [1, 3, 5];
    saved.player = { x: -834, z, yaw: 0 };
    const inWall = z === -454;
    expect(game.solid(-834, z, 0.34)).toBe(inWall);
    game.restore(saved);
    const { x, z: now } = game.player;
    expect([...game.visited]).toEqual([1, 3, 5]);
    expect(game.solid(x, now, 0.34)).toBe(false);
    if (inWall) expect(Math.hypot(x + 834, now - z)).toBeLessThan(10);
    else expect(game.player).toEqual(saved.player);
    expect(libraryLocal(x, now).v).toBeLessThan(-20);
  }
});
