import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const dt = 1 / 60;
const aspects = [1360 / 800, 390 / 844];
const lingfeng4 = -1.2467475856709782;
const lingfeng9 = 2.098958989682257;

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

function place(game: Game, x: number, z: number, yaw: number, pitch: number) {
  Object.assign(game.player, { x, z, yaw });
  Object.assign(game, { view: yaw, pitch, closeCamera: false });
}

function lookPitch(camera: T.PerspectiveCamera) {
  return Math.asin(-camera.getWorldDirection(new T.Vector3()).y);
}

function checkFigure(game: Game, camera: T.PerspectiveCamera, verifiedWall: T.Object3D) {
  camera.updateMatrixWorld();
  const { x, z } = game.player;
  const eye = camera.position;
  expect(Math.abs(lookPitch(camera))).toBeLessThan(0.42);
  expect(eye.y - game.height).toBeLessThan(2.75);
  expect(game.closeCamera).toBe(false);
  expect(game.solid(eye.x, eye.z, 0.15, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
  for (const height of [0.17, 0.55, 0.95, 1.38, 1.69]) {
    const target = new T.Vector3(x, game.height + height, z);
    const projected = target.clone().project(camera);
    expect(Math.abs(projected.x)).toBeLessThan(0.93);
    expect(Math.abs(projected.y)).toBeLessThan(0.93);
    expect(Math.abs(projected.z)).toBeLessThan(1);
    const direction = target.sub(eye);
    const sight = new T.Raycaster(
      eye,
      direction.clone().normalize(),
      0.015,
      direction.length() - 0.015,
    );
    expect(sight.intersectObject(verifiedWall, false)).toHaveLength(0);
  }
}

test("Lingfeng 04 and the police apron hold the whole walker clear of the graded model", async () => {
  const game = district();
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  const walls = scene.getObjectByName("block_-3_-4_");
  if (!walls) throw new Error("Graded wall meshes are missing");

  const approach = 0.5073950049033723;
  place(game, -552.64, -690.87, approach, 0.025);
  for (let frame = 0; frame < 140; frame++) game.tick(dt, 0, 1, false, false);
  const { x: stopX, z: stopZ } = game.player;
  expect(game.solid(stopX, stopZ, 0.34)).toBe(false);
  expect(stopZ).toBeGreaterThan(-694.6);
  expect(stopZ).toBeLessThan(-693.9);

  for (const [x, z, yaw, pitch] of [
    [-502.92, -734.01, lingfeng4, 0.025],
    [-502.4, -743.79, lingfeng4, 0.025],
    [stopX, stopZ, approach, -0.075],
    [stopX, stopZ, 0.48489500490337256, 0.165],
    [stopX, stopZ, Math.PI, 0.025],
  ] as const) {
    for (const aspect of aspects) {
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      const chase = chaseState({ matches: false });
      place(game, x, z, yaw, pitch);
      game.speed = 0;
      follow(game, camera, chase, dt);
      checkFigure(game, camera, walls);
      expect([game.player.x, game.player.z, game.view, game.pitch]).toEqual([x, z, yaw, pitch]);
      game.firstPerson = true;
      follow(game, camera, chase, dt);
      expect([camera.position.x, camera.position.z]).toEqual([x, z]);
      game.firstPerson = false;
    }
  }

  // Reproduce the browser's side look at the eastern wall, then move forward.
  for (const aspect of aspects) {
    const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    const x = -541.51;
    const z = -696.07;
    const firstView = -0.1744801477;
    place(game, x, z, firstView, -0.1066667175);
    game.speed = 0;
    for (let frame = 0; frame < 12; frame++) follow(game, camera, chase, dt);
    game.view = firstView - 1.17;
    game.manualView = 1.8;
    for (let frame = 0; frame < 7; frame++) follow(game, camera, chase, dt);
    checkFigure(game, camera, walls);
    expect([game.player.x, game.player.z, game.player.yaw]).toEqual([x, z, firstView]);
    game.recenter();
    for (let frame = 0; frame < 82; frame++) {
      game.tick(dt, 0, 1, false, false);
      follow(game, camera, chase, dt);
      expect(Math.abs(lookPitch(camera))).toBeLessThan(0.42);
      expect(camera.position.y - game.height).toBeLessThan(2.75);
    }
    expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeGreaterThan(2);
  }
});

test("Lingfeng 09 route corner keeps a steady pitch at desktop and portrait widths", () => {
  const game = district();
  const route = [
    [-446.22, -637.12],
    [-436.35, -630.86],
    [-434.2, -638.96],
    [-436.2, -647.04],
  ] as const;
  for (const aspect of aspects) {
    const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    place(game, ...route[0], lingfeng9, 0.025);
    follow(game, camera, chase, dt);
    let pitch = lookPitch(camera);
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1]!;
      const [bx, bz] = route[i]!;
      const frames = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.07);
      for (let frame = 1; frame <= frames; frame++) {
        const x = T.MathUtils.lerp(ax, bx, frame / frames);
        const z = T.MathUtils.lerp(az, bz, frame / frames);
        // The recorded walk goes around the wall between these sparse samples.
        if (game.solid(x, z, 0.34)) continue;
        Object.assign(game.player, { x, z });
        follow(game, camera, chase, dt);
        const nextPitch = lookPitch(camera);
        expect(Math.abs(nextPitch)).toBeLessThan(0.45);
        expect(Math.abs(nextPitch - pitch)).toBeLessThan(0.05);
        expect(game.closeCamera).toBe(false);
        pitch = nextPitch;
      }
    }
  }
});
