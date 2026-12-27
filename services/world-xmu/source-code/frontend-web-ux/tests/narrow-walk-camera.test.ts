import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { post } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const dt = 1 / 60;
const screens = [1360 / 800, 390 / 844];
const tree = [-545.79, -540.85, 4.73957152, -0.055] as const;
const retreat = [-545.07, -541.5, 1.20894652185, -0.11] as const;
const ray = new T.Raycaster();

function district() {
  const game = new Game();
  const scene = new T.Scene();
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
    for (const _ of worldSections(scene, game, true, new T.CanvasTexture(canvas))) {
      /* drain */
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

function place(game: Game, x: number, z: number, yaw: number, pitch: number) {
  Object.assign(game.player, { x, z, yaw });
  Object.assign(game, { view: yaw, pitch, manualView: 100, speed: 0, closeCamera: false });
  expect(game.solid(x, z, 0.34)).toBe(false);
}

function rig(game: Game, aspect: number) {
  const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
  const chase = chaseState({ matches: false });
  return {
    camera,
    frame() {
      const { x, z } = game.player;
      const { view, pitch } = game;
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      expect([game.player.x, game.player.z, game.view, game.pitch]).toEqual([x, z, view, pitch]);
    },
  };
}

function figure(
  game: Game,
  camera: T.PerspectiveCamera,
  meshes: T.Object3D[],
  heights = [0.17, 0.95, 1.38, 1.69],
) {
  const eye = camera.position;
  expect(game.closeCamera).toBe(false);
  expect(eye.y - game.height).toBeLessThan(2.65);
  expect(Math.abs(camera.getWorldDirection(new T.Vector3()).y)).toBeLessThan(0.49);
  expect(game.solid(eye.x, eye.z, 0.15, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
  for (const height of heights) {
    const target = new T.Vector3(game.player.x, game.height + height, game.player.z);
    expect(
      target
        .clone()
        .project(camera)
        .toArray()
        .every((v) => Math.abs(v) < 1),
    ).toBe(true);
    const direction = target.sub(eye);
    ray.far = direction.length() - 0.015;
    ray.set(eye, direction.normalize());
    expect(ray.intersectObjects(meshes, false)).toHaveLength(0);
  }
}

test("Duxing keeps the walker visible during both full orbits and the reverse walk", () => {
  const { game, scene } = district();
  const trunk: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  scene.traverse((object) => {
    if (!(object instanceof T.InstancedMesh) || object.geometry !== post) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix).premultiply(object.matrixWorld);
      const x = matrix.elements[12]!;
      const z = matrix.elements[14]!;
      if (Math.hypot(x + 546.37854, z + 541.16665) > 0.02) continue;
      const piece = new T.Mesh(object.geometry, object.material);
      piece.matrixWorld.copy(matrix);
      trunk.push(piece);
    }
  });
  expect(trunk).toHaveLength(2);
  for (const aspect of screens) {
    for (const sense of [-1, 1]) {
      place(game, ...tree);
      const { camera, frame } = rig(game, aspect);
      const previous = new T.Vector3();
      for (let degree = 0; degree <= 360; degree++) {
        const yaw = tree[2] + (sense * degree * Math.PI) / 180;
        game.view = Math.atan2(Math.sin(yaw), Math.cos(yaw));
        frame();
        figure(game, camera, trunk);
        if (degree) expect(camera.position.distanceTo(previous)).toBeLessThan(0.36);
        previous.copy(camera.position);
      }
    }

    place(game, ...retreat);
    const { camera, frame } = rig(game, aspect);
    frame();
    for (let i = 0; i < 115; i++) {
      const previous = camera.position.clone();
      game.tick(dt, 0, -1, false, false);
      frame();
      figure(game, camera, trunk);
      expect(camera.position.distanceTo(previous)).toBeLessThan(0.36);
      if (game.speed > 2) {
        const { x, z, yaw } = game.player;
        const stepX = x + Math.sin(yaw) * 1.1;
        const stepZ = z - Math.cos(yaw) * 1.1;
        if (!game.solid(stepX, stepZ, 0.34)) {
          const tread = new T.Vector3(stepX, terrainHeight(stepX, stepZ) + 0.3, stepZ);
          expect(
            tread
              .project(camera)
              .toArray()
              .every((v) => Math.abs(v) < 1),
          ).toBe(true);
        }
      }
    }
    expect(Math.hypot(game.player.x - retreat[0], game.player.z - retreat[1])).toBeGreaterThan(6);
    for (let i = 0; i < 48; i++) frame();
    const reach = Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z);
    expect(reach).toBeCloseTo(3.06 + (aspect < 0.75 ? 1.03 / aspect : 0), 3);

    game.firstPerson = true;
    frame();
    expect([camera.position.x, camera.position.z]).toEqual([game.player.x, game.player.z]);
    game.firstPerson = false;
  }
});

test("Fengting and Jingxian keep the walker clear of the graded district meshes", async () => {
  const { game } = district();
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  const buildings = scene.getObjectByName("block_-3_-3_");
  const annex = scene.getObjectByName("block_-3_-2_");
  if (!buildings || !annex) throw new Error("Graded district meshes are missing");
  for (const pose of [
    [-591.25564, -545.22641, -2.2739125, -0.14],
    [-594.98, -550.49, -2.6414125, -0.1],
    [-612.43, -550.12, -1.2248525, 0.025],
    [-617.79, -537.5, -1.2248525, 0.025],
    [-618.51, -530.15, Math.PI, -0.045],
    [-588.61396321, -470.50296916, -2.7078949165, 0.06],
    [-534.9, -486.75, -0.5723961, 0.025],
    [-529.89, -496.82, 0.461669, 0.025],
  ] as const) {
    for (const aspect of screens) {
      place(game, pose[0], pose[1], pose[2], pose[3]);
      const { camera, frame } = rig(game, aspect);
      frame();
      figure(game, camera, [buildings, annex]);
    }
  }

  for (const aspect of screens) {
    place(game, -534.9, -486.75, -0.5723961, 0.025);
    const { camera, frame } = rig(game, aspect);
    frame();
    for (const [direction, frames] of [
      [1, 90],
      [-1, 105],
      [0, 60],
    ]) {
      for (let i = 0; i < frames!; i++) {
        game.tick(dt, 0, direction!, false, false);
        frame();
        figure(game, camera, [buildings, annex], [1.38, 1.69]);
      }
    }
  }
});
