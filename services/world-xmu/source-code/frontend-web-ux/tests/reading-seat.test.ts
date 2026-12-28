import { expect, test } from "bun:test";
import { Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow, seatedEye } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { haiyunLife } from "../src/pages/home/haiyun-life";
import { createReadingSeating, readingChair, readingTargets } from "../src/pages/home/reading-seat";

const dt = 1 / 60;
const doorInside = { x: 1084, z: -271.3 };

function withLibrary() {
  const context = new Proxy(
    {
      measureText: () => ({ width: 80 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const game = new Game();
  const scene = new Scene();
  const campus = new Campus(scene, game, false);
  campus.sign = () => {};
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    haiyunLife(campus);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

function walk(game: Game, to: Point) {
  for (let i = 0; i < 250 && distance(game.player, to) > 0.12; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(dt, 0, 1, false, false);
  }
  for (let i = 0; i < 30; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.23);
}

test("walk from the south door to the window, sit, look, read the saved aisle and walk back", () => {
  const { game } = withLibrary();
  const seating = createReadingSeating(game);
  expect(game.teleport(doorInside, 0.8, -0.1)).toBe(true);
  game.roomView = true;
  const entryCount = game.relocations;
  expect(seating.available()).toBeUndefined();
  expect(seating.lookAt("bears")).toBe(false);
  walk(game, readingChair.approach);
  expect(game.relocations).toBe(entryCount);
  expect(seating.available()).toBe(readingChair);
  const saved = game.snapshot();
  expect(seating.enter()).toBe(true);
  expect(seating.enter()).toBe(false);
  expect(seating.chair()).toBe(readingChair);
  expect(game.player).toEqual({ x: readingChair.x, z: readingChair.z, yaw: readingChair.yaw });
  const windowYaw = game.view;
  expect(seating.lookAt("bears")).toBe(true);
  expect(game.view).not.toBe(windowYaw);
  expect(seating.lookAt("shelf")).toBe(true);
  for (let i = 0; i < 30; i++) game.tick(dt, 0, 1, false, false);
  expect(distance(game.player, readingChair)).toBe(0);
  expect(game.snapshot()).toMatchObject({
    player: saved.player,
    pitch: saved.pitch,
    view: saved.view,
  });
  const reloaded = withLibrary().game;
  expect(game.snapshot().roomView).toBe(true);
  reloaded.restore(game.snapshot());
  expect(reloaded.roomView).toBe(true);
  expect(reloaded.seated).toBe(false);
  expect(reloaded.player).toEqual(saved.player);
  expect(seating.leave()).toBe(true);
  expect(seating.chair()).toBeUndefined();
  expect(game.snapshot()).toEqual(saved);
  const exitCount = game.relocations;
  walk(game, doorInside);
  expect(game.relocations).toBe(exitCount);
  expect(seating.available()).toBeUndefined();
});

test("the seated first-person camera can see the window, both bears and the shelf", () => {
  const { game, scene } = withLibrary();
  expect(game.teleport(readingChair.approach, 0, 0)).toBe(true);
  const seating = createReadingSeating(game);
  expect(seating.enter()).toBe(true);
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.1, 70);
    const chase = chaseState({ matches: false });
    for (const view of ["window", "bears", "shelf"] as const) {
      expect(seating.lookAt(view)).toBe(true);
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      expect(camera.position.toArray()).toEqual([
        readingChair.x,
        readingChair.y + seatedEye,
        readingChair.z,
      ]);
      const { x, y, z } = readingTargets[view];
      const screen = new Vector3(x, y, z).project(camera);
      expect(screen.x).toBeCloseTo(0, 5);
      expect(screen.y).toBeCloseTo(0, 5);
      for (const offset of view === "bears" ? [-0.151, 0.151] : [0]) {
        const ray = new Vector3(x + offset, y, z).sub(camera.position);
        const far = ray.length() - 0.12;
        const hits = new Raycaster(camera.position, ray.normalize(), 0.1, far).intersectObject(
          scene,
        );
        const opaque = hits.filter(
          ({ object }) =>
            object instanceof Mesh &&
            !Array.isArray(object.material) &&
            !object.material.transparent,
        );
        expect(opaque).toHaveLength(0);
      }
    }
  }
});

test("unavailable when mounted or blocked and cleared by an external relocation", () => {
  const { game } = withLibrary();
  const seating = createReadingSeating(game);
  expect(game.teleport(readingChair.approach, 0, 0)).toBe(true);
  game.passengerY = readingChair.y;
  expect(seating.enter()).toBe(false);
  game.passengerY = undefined;
  const car = game.car;
  game.car = { ...readingChair.approach, yaw: 0 };
  expect(seating.enter()).toBe(false);
  game.car = car;
  expect(seating.enter()).toBe(true);
  expect(game.teleport(doorInside, 0, 0)).toBe(true);
  expect(seating.lookAt("window")).toBe(false);
  expect(seating.leave()).toBe(false);
  expect(game.player).toMatchObject(doorInside);
});
