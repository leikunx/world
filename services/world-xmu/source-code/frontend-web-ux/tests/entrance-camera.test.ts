import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

function district() {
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
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new T.Scene(), game, true, new T.CanvasTexture(canvas))) {
      /* drain */
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

const fixedPoses = [
  [-720.52, -680.37, -0.415193339399432, 0.05],
  [-638.02, -700.91, 3.6682546696461165, 0.075],
  [-638.02, -700.91, 4.163, 0.065],
  [-638.02, -700.91, 4.343, -0.04],
  [-641.24, -700.28, 4.043, -0.055],
  // The rounded Danan 7 save duplicates multiple frames. This nearby clear
  // position reproduces the reported lift with its saved yaw and pitch.
  [-645.44, -569.89, -4.645334679867049, -0.07],
] as const;

const dt = 1 / 60;
const aspects = [1360 / 800, 390 / 844];
const microscopeView = -0.415193339399432;
const microscopePinch = [-720.49, -680.51, microscopeView, 0.05] as const;
const microscopePasses = [
  [
    [-720.50946, -680.55414],
    [-718.11863, -676.21738],
  ],
  [
    [-720.50946, -680.55414],
    [-718.08816, -676.14914],
  ],
  [
    [-720.51605, -680.53958],
    [-718.12671, -676.26575],
  ],
] as const;

function place(game: Game, [x, z, yaw, pitch]: readonly [number, number, number, number]) {
  Object.assign(game.player, { x, z, yaw });
  Object.assign(game, { view: yaw, pitch, closeCamera: false });
}

function reach(game: Game, camera: T.PerspectiveCamera) {
  return Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z);
}

function framing(game: Game, camera: T.PerspectiveCamera) {
  camera.updateMatrixWorld();
  const { x, z } = game.player;
  const eye = camera.position;
  expect(eye.y - game.height).toBeLessThan(2.65);
  expect(Math.abs(camera.getWorldDirection(new T.Vector3()).y)).toBeLessThan(0.46);
  expect(game.solid(eye.x, eye.z, 0.155, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
  expect(game.closeCamera).toBe(false);
  for (const height of [1.37, 1.68]) {
    const target = new T.Vector3(x, game.height + height, z);
    const screen = target.clone().project(camera);
    expect(Math.abs(screen.x)).toBeLessThan(0.93);
    expect(Math.abs(screen.y)).toBeLessThan(0.93);
    expect(screen.z).toBeGreaterThan(-1);
    expect(screen.z).toBeLessThan(1);
    for (let i = 1; i < 10; i++) {
      const sample = eye.clone().lerp(target, i / 10);
      const y = sample.y - terrainHeight(sample.x, sample.z);
      expect(game.solid(sample.x, sample.z, 0.035, y)).toBe(false);
    }
  }
}

function pierSightlines(game: Game, camera: T.PerspectiveCamera, piers: T.Object3D) {
  const { x, z, yaw } = game.player;
  for (const height of [1.37, 1.68]) {
    for (const side of [-0.3, -0.15, 0, 0.15, 0.3]) {
      const sightline = new T.Vector3(
        x + Math.cos(yaw) * side,
        game.height + height,
        z + Math.sin(yaw) * side,
      ).sub(camera.position);
      const sight = new T.Raycaster(
        camera.position,
        sightline.clone().normalize(),
        0.015,
        sightline.length() - 0.01,
      );
      expect(sight.intersectObject(piers, false)).toHaveLength(0);
    }
  }
}

test("tight walking views keep the player framed at the reviewed awning, gate and courtyard", () => {
  const game = district();
  for (const pose of fixedPoses) {
    for (const aspect of aspects) {
      place(game, pose);
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      const chase = chaseState({ matches: false });
      follow(game, camera, chase, dt);
      framing(game, camera);
      expect([game.player.x, game.player.z, game.view, game.pitch]).toEqual([...pose]);
    }
  }
});

test("the shoulder ray clears the microscope pier and recovers over three close passes", async () => {
  const game = district();
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  const piers = scene.getObjectByName("block_-4_-4_");
  if (!piers) throw new Error("Microscope pier mesh is missing");

  for (const aspect of aspects) {
    const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (const [forward, reverse] of microscopePasses) {
      for (const pose of [microscopePinch, [...forward, microscopeView, 0.05]] as const) {
        place(game, pose);
        follow(game, camera, chase, dt);
        framing(game, camera);
        pierSightlines(game, camera, piers);
        expect(reach(game, camera)).toBeLessThan(1.5);
      }
      let last = reach(game, camera);
      place(game, [...reverse, microscopeView, 0.025]);
      for (let frame = 0; frame < 60; frame++) {
        follow(game, camera, chase, dt);
        const next = reach(game, camera);
        expect(next - last).toBeLessThan(0.218);
        last = next;
      }
      framing(game, camera);
      pierSightlines(game, camera, piers);
      expect(last).toBeCloseTo(aspect < 0.75 ? 3.06 + 1.03 / aspect : 3.06, 3);
    }
    game.firstPerson = true;
    follow(game, camera, chase, dt);
    expect(reach(game, camera)).toBe(0);
    game.firstPerson = false;
  }
});
