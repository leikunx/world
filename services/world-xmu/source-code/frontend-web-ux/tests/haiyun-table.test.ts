import { expect, test } from "bun:test";
import { Box3, CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import {
  atHaiyunCounter,
  createHaiyunTable,
  haiyunChair,
  haiyunCounter,
  haiyunTrayPath,
} from "../src/pages/home/haiyun-table";
import { createHaiyunTray } from "../src/pages/home/haiyun-tray";
import { qinyeCamera } from "../src/pages/home/qinye-camera";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";

function loadWorld(high: boolean) {
  const game = new Game();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the same shell, kitchen glazing and table footprints as play.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function walk(game: Game, points: readonly Point[], dt: number) {
  const relocations = game.relocations;
  for (const point of points) {
    expect(traceSteps(game, game.player, point, true), JSON.stringify(point)).not.toBeNull();
    for (let i = 0; i * dt < 20 && distance(game.player, point) > 0.045; i++) {
      game.view = Math.atan2(point.x - game.player.x, game.player.z - point.z);
      game.tick(dt, 0, Math.min(1, distance(game.player, point) * 3), false, false);
    }
    expect(distance(game.player, point)).toBeLessThan(0.046);
  }
  expect(game.relocations).toBe(relocations);
}

for (const high of [false, true]) {
  test(`first hall window seating follows the existing counter and west aisle (${high ? "high" : "low"})`, () => {
    const game = loadWorld(high);
    const table = createHaiyunTable(game);
    const dt = high ? 1 / 60 : 1 / 30;

    // The review entered through the eastern doorway of the same hall.
    expect(game.walkTo({ x: 1084.25, z: -337 }, 0)).toBe(true);
    walk(
      game,
      [
        { x: 1084.25, z: -344.15 },
        { x: 1048.5, z: -344.15 },
        ...haiyunTrayPath.slice(0, 3).reverse(),
      ],
      dt,
    );
    game.view = haiyunCounter.yaw + Math.PI;
    expect(atHaiyunCounter(game)).toBe(false);
    game.view = haiyunCounter.yaw;
    expect(atHaiyunCounter(game)).toBe(true);
    expect(table.available()).toBeUndefined();

    walk(game, haiyunTrayPath.slice(1), dt);
    expect(atHaiyunCounter(game)).toBe(false);
    expect(table.available()).toBe(haiyunChair);
    const aisle = { ...game.player };
    const facing = game.view;
    expect(game.solid(haiyunChair.x, haiyunChair.z, 0.34)).toBe(true);
    expect(traceSteps(game, game.player, haiyunChair, true)).toBeNull();
    expect(table.enter()).toBe(true);
    expect(table.chair()).toBe(haiyunChair);
    expect(table.available()).toBeUndefined();
    expect(table.enter()).toBe(false);
    expect(game.height).toBeCloseTo(haiyunChair.y, 5);
    expect(game.roomView).toBe(true);
    expect(game.snapshot().player).toEqual(aisle);
    expect(game.snapshot().view).toBe(facing);

    expect(table.leave()).toBe(true);
    expect(game.player).toEqual(aisle);
    expect(game.view).toBe(facing);
    expect(game.roomView).toBe(false);
    expect(table.chair()).toBeUndefined();
    walk(game, [{ x: 1049.75, z: -338.5 }], dt);

    // The photographed preparation booth stays a separate solid room front.
    expect(game.walkTo({ x: 1068.19, z: -356.16 }, 0)).toBe(true);
    expect(atHaiyunCounter(game)).toBe(false);
    expect(table.available()).toBeUndefined();
  });
}

test("the seated first-person camera keeps both complete trays in frame", () => {
  const game = loadWorld(true);
  const seat = createHaiyunTable(game);
  expect(game.walkTo(haiyunChair.approach, 0)).toBe(true);
  expect(seat.enter()).toBe(true);
  expect(game.roomView).toBe(true);

  const tray = createHaiyunTray(new Scene(), "rice");
  try {
    const { x, y, z } = haiyunChair.table;
    tray.mesh.position.set(x, y, z);
    tray.mesh.rotation.y = -haiyunChair.yaw;
    const corners = new Box3().setFromObject(tray.mesh);
    expect(corners.min.z).toBeGreaterThan(-348.25 - 0.78 / 2);
    expect(corners.max.z).toBeLessThan(-348.25 + 0.78 / 2);
    expect(corners.min.x).toBeGreaterThan(1051.16 - 2.5 / 2);
    expect(corners.max.x).toBeLessThan(1051.16 + 2.5 / 2);

    const vertex = new Vector3();
    for (const [aspect, limit] of [
      [775 / 456, 0.9],
      [238 / 516, 0.9],
      [320 / 780, 0.93],
    ] as const) {
      const camera = new PerspectiveCamera(61, aspect, 0.08, 2400);
      qinyeCamera(game, camera, haiyunChair, undefined, 1 / 60);
      camera.updateMatrixWorld(true);
      for (const portion of ["rice", "noodle"] as const) {
        tray.portion(portion, false);
        const positions = tray.mesh.geometry.getAttribute("position");
        let widest = 0;
        let lowest = Infinity;
        let highest = -Infinity;
        for (let i = 0; i < positions.count; i++) {
          vertex
            .fromBufferAttribute(positions, i)
            .applyMatrix4(tray.mesh.matrixWorld)
            .project(camera);
          widest = Math.max(widest, Math.abs(vertex.x));
          lowest = Math.min(lowest, vertex.y);
          highest = Math.max(highest, vertex.y);
        }
        expect(widest).toBeLessThan(limit);
        expect(lowest).toBeGreaterThan(-0.55);
        expect(highest).toBeLessThan(0.65);
      }
    }
  } finally {
    tray.dispose();
  }
});
