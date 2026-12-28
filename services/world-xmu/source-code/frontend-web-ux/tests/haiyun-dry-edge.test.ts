import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene } from "three";
import { bounds } from "../../backend-service/landmarks";
import { isSaveData } from "../../backend-service/save";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { furongLevel, waterHeight } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const step = 1 / 60;
const seam = 1520;
const routes = [
  { name: "46280", x: 1519.55, z: 470.43, boatX: 1520.06 },
  { name: "grass", x: 1519.47, z: 518.47, boatX: 1520.04 },
  { name: "70438", x: 1519.87, z: 611.92, boatX: 1520.03 },
] as const;

let layout: Game | undefined;
function surveyedWorld() {
  if (layout) return layout;
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (object, key) => Reflect.get(object, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  try {
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Register the normal terrain, walls and ground-level supports.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  layout = game;
  return game;
}

function world() {
  const { obstacles, walks, areas, bridges, footbridge } = surveyedWorld();
  return Object.assign(new Game(), { obstacles, walks, areas, bridges, footbridge });
}

function assertDry(game: Game, camera: PerspectiveCamera) {
  const { x, z } = game.player;
  const ground = terrainHeight(x, z);
  if (!game.walkingOnGround || waterHeight(x, z) !== undefined)
    throw new Error(
      `Expected dry walk at (${x.toFixed(3)}, ${z.toFixed(3)}), height ${game.height}`,
    );
  expect(game.height).toBeGreaterThanOrEqual(ground - 0.04);
  expect(game.walkCameraHeight()).toBeGreaterThanOrEqual(ground - 0.04);
  const { x: eyeX, y: eyeY, z: eyeZ } = camera.position;
  expect(eyeY).toBeGreaterThan(terrainHeight(eyeX, eyeZ) + 0.6);
}

type Motion = "walk" | "run" | "sidestep";
function cross(
  game: Game,
  camera: PerspectiveCamera,
  chase: ReturnType<typeof chaseState>,
  motion: Motion,
  toEast: boolean,
) {
  const direction = toEast ? 1 : -1;
  game.view = motion === "sidestep" ? 0 : (direction * Math.PI) / 2;
  const stop = seam + direction * 0.9;
  let peak = 0;
  for (let frame = 0; frame < 100 && direction * (game.player.x - stop) < 0; frame++) {
    const lateral = motion === "sidestep" ? direction : 0;
    game.tick(step, lateral, lateral ? 0 : 1, motion === "run", false);
    follow(game, camera, chase, step);
    assertDry(game, camera);
    peak = Math.max(peak, game.speed);
  }
  expect(direction * (game.player.x - stop)).toBeGreaterThanOrEqual(0);
  if (motion === "run") expect(peak).toBeGreaterThan(6);
}

for (const route of routes) {
  for (const motion of ["walk", "run", "sidestep"] as const) {
    test(`${route.name} ${motion} stays on the same ground across the cut and back`, () => {
      for (const dz of [-1.5, 0, 1.5]) {
        const z = route.z + dz;
        const game = world();
        expect(game.walkTo({ x: route.x, z }, Math.PI / 2)).toBe(true);
        expect(game.player.x).toBeCloseTo(route.x, 3);
        expect(game.player.z).toBeCloseTo(z, 3);
        const relocations = game.relocations;
        const camera = new PerspectiveCamera(62, 16 / 9, 0.16, 1800);
        const chase = chaseState({ matches: false });
        expect(game.roomView).toBe(false);
        cross(game, camera, chase, motion, true);
        game.changeView();
        expect(game.roomView).toBe(true);
        game.tick(step, 0, 0, false, false);
        follow(game, camera, chase, step);
        assertDry(game, camera);
        if (dz === 0 && motion === "walk") {
          for (let frame = 0; frame < 22 * 60; frame++) {
            game.tick(step, 0, 0, false, false);
            follow(game, camera, chase, step);
            assertDry(game, camera);
            expect(game.player.x).toBeGreaterThan(seam);
          }
          expect(game.speed).toBe(0);
        }
        cross(game, camera, chase, motion, false);
        game.changeView();
        expect(game.roomView).toBe(false);
        follow(game, camera, chase, step);
        assertDry(game, camera);
        expect(game.player.z).toBeCloseTo(z, 3);
        expect(game.relocations).toBe(relocations);
      }
    });
  }
}

const save = { ...new Game().snapshot(), visited: [0, 5], daylight: 2 };

test("old boats at all three reported dry edge poses restore to the same ground", () => {
  for (const { boatX, z } of routes) {
    const player = { x: boatX, z, yaw: Math.PI / 2 };
    const old = { ...save, player, boating: true, firstPerson: true };
    expect(isSaveData(old)).toBe(true);
    const game = world();
    game.restore(old);
    expect(game.player).toEqual(player);
    expect(game.walkingOnGround).toBe(true);
    expect(game.boating || game.firstPerson).toBe(false);
    expect(game.height).toBeCloseTo(terrainHeight(player.x, player.z), 2);
    const repaired = game.snapshot();
    expect(isSaveData(repaired)).toBe(true);
    expect(repaired).toMatchObject({
      visited: save.visited,
      daylight: save.daylight,
      car: save.car,
    });
    const resumed = world();
    resumed.restore(repaired);
    expect(resumed.snapshot()).toEqual(repaired);
  }
});

test("valid foot saves on either side retain pose, selected walking camera and progress", () => {
  for (const { z } of routes) {
    for (const x of [seam - 0.44, seam + 0.64]) {
      const player = { x, z, yaw: 1.2 };
      const state = { ...save, player, roomView: true as const, view: 1.4, pitch: -0.05 };
      expect(isSaveData(state)).toBe(true);
      const game = world();
      game.restore(state);
      expect(game.walkingOnGround).toBe(true);
      expect(game.roomView).toBe(true);
      expect(game.snapshot()).toMatchObject(state);
    }
  }
});

test("dry continuation in the east and south does not relax the existing play caps", () => {
  expect(bounds).toMatchObject({ east: 1650, south: 715 });
  const dryPoints = [
    [bounds.east, 120],
    [609, 732],
    [632, 737],
    [652, 737],
    [672, 733],
  ] as const;
  for (const [x, z] of dryPoints) {
    expect(terrainHeight(x, z)).toBeGreaterThan(0);
    expect(waterHeight(x, z)).toBeUndefined();
  }
  const approaches = [
    { axis: "x", limit: bounds.east, point: { x: bounds.east - 1.5, z: 120 }, yaw: Math.PI / 2 },
    { axis: "z", limit: bounds.south, point: { x: 720, z: bounds.south - 1.5 }, yaw: Math.PI },
  ] as const;
  for (const { point, yaw, axis, limit } of approaches) {
    const game = world();
    // A nearby pin can resolve to safe ground inside the cap.
    expect(game.walkTo({ ...point, [axis]: limit + 12 }, yaw)).toBe(true);
    expect(game.walkingOnGround).toBe(true);
    expect(game.player[axis]).toBeLessThan(limit);
    const landed = { ...game.player };
    expect(game.walkTo({ ...point, [axis]: limit + 90 }, yaw)).toBe(false);
    expect(game.player).toEqual(landed);

    expect(game.walkTo(point, yaw)).toBe(true);
    const start = game.player[axis];
    for (let frame = 0; frame < 90; frame++) {
      game.tick(step, 0, 1, true, false);
      expect(game.walkingOnGround).toBe(true);
      expect(game.player[axis]).toBeLessThanOrEqual(limit);
    }
    expect(game.player[axis]).toBeGreaterThan(start + 0.5);

    game.toggleFlight();
    expect(game.flying).toBe(true);
    for (let frame = 0; frame < 160; frame++) {
      game.tick(step, 0, 1, true, false, 1);
      expect(game.player[axis]).toBeLessThanOrEqual(limit);
    }
    expect(game.player[axis]).toBeCloseTo(limit, 3);
    game.toggleFlight();
    expect(game.falling).toBe(true);
    for (let frame = 0; frame < 420 && game.flying; frame++) {
      game.tick(step, 0, 1, false, false);
      expect(game.player[axis]).toBeLessThanOrEqual(limit);
    }
    expect(game.walkingOnGround).toBe(true);
    expect(game.player[axis]).toBeLessThan(limit);
  }
});

test("Baicheng coast still switches between feet and a boat", () => {
  const coast = world();
  expect(coast.teleport({ x: -276, z: 306 }, Math.PI)).toBe(true);
  for (let frame = 0; frame < 75; frame++) coast.tick(step, 0, 1, true, false);
  expect(coast.boating).toBe(true);
  expect(coast.height).toBeCloseTo(-0.15, 4);
  for (let frame = 0; frame < 90; frame++) coast.tick(step, 0, -1, true, false);
  expect(coast.walkingOnGround).toBe(true);
});

test("Furong still needs deliberate boarding and lets the boat return to shore", () => {
  const lake = world();
  expect(lake.walkTo({ x: -541, z: -243 }, -Math.PI / 2)).toBe(true);
  expect(lake.canBoardFurong).toBe(false);
  for (let frame = 0; frame < 120; frame++) lake.tick(step, 0, 1, true, false);
  expect(lake.walkingOnGround).toBe(true);
  expect(lake.canBoardFurong).toBe(true);
  expect(lake.interact()).toBe("");
  expect(lake.boating).toBe(true);
  expect(lake.height).toBeCloseTo(furongLevel + 0.013, 4);
  for (let frame = 0; frame < 90; frame++) lake.tick(step, 0, -1, true, false);
  expect(lake.walkingOnGround).toBe(true);
});
