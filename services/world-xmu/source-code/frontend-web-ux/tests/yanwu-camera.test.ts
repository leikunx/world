import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chemistryLensBlocked } from "../src/pages/home/chemistry-camera";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { terrainHeight } from "../src/pages/home/relief";
import { yanwuSightAt } from "../src/pages/home/yanwu-camera";

const dt = 1 / 60;
const aspects = [1360 / 800, 390 / 844];
const start = { x: -1449.89, z: -798.06, view: 0.6605486594288114, pitch: 0.025 };
const toward = { view: -0.7944513405711886, pitch: -0.14 };
const dragged = { view: -3.0444513405711886, pitch: -0.315 };
const oldContact = { x: -1452.45, z: -800.57, ...toward };
const oldStop = { x: -1452.55, z: -802.22, ...dragged };
const wallYaw = Math.atan2(37.6, 37.5);
const wallGap = (x: number, z: number) =>
  (x + 1453.75) * Math.sin(wallYaw) + (z + 801.5) * Math.cos(wallYaw);
const wallPoint = (u: number, v: number) => ({
  x: -1453.75 + u * Math.cos(wallYaw) + v * Math.sin(wallYaw),
  z: -801.5 - u * Math.sin(wallYaw) + v * Math.cos(wallYaw),
});

function district(high: boolean) {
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
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Keep the same terrain, stairs, foliage and approach collisions as the walkthrough.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

async function loadBuildings() {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  return scene;
}

const model = loadBuildings();

function nearby(roots: T.Object3D[]) {
  const area = new T.Box3().setFromCenterAndSize(
    new T.Vector3(start.x, 22, start.z),
    new T.Vector3(52, 14, 36),
  );
  const bounds = new T.Box3();
  const matrix = new T.Matrix4();
  const parts: T.Mesh[] = [];
  for (const root of roots)
    root.traverse((child) => {
      if (!(child instanceof T.Mesh) || !child.visible) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox!;
      if (!(child instanceof T.InstancedMesh)) {
        if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(area)) parts.push(child);
        return;
      }
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
        if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(area)) continue;
        const part = new T.Mesh(child.geometry, child.material);
        part.matrixWorld.copy(matrix);
        parts.push(part);
      }
    });
  return parts;
}

function locate(game: Game, pose: typeof start) {
  expect(game.teleport(pose, pose.view, pose.pitch)).toBe(true);
  expect(game.player.x).toBeCloseTo(pose.x, 6);
  expect(game.player.z).toBeCloseTo(pose.z, 6);
  Object.assign(game, { view: pose.view, pitch: pose.pitch, manualView: 100, closeCamera: false });
}

function visible(camera: T.PerspectiveCamera, point: T.Vector3, meshes: T.Mesh[]) {
  const screen = point.clone().project(camera);
  if (!screen.toArray().every((value) => Math.abs(value) < 1)) return false;
  const direction = point.clone().sub(camera.position);
  const ray = new T.Raycaster(
    camera.position,
    direction.clone().normalize(),
    0,
    direction.length() - 0.021,
  );
  return ray.intersectObjects(meshes, false).length === 0;
}

function hasVisibleGround(game: Game, camera: T.PerspectiveCamera, meshes: T.Mesh[]) {
  const { x, z } = game.player;
  if (visible(camera, new T.Vector3(x, game.height + 0.1, z), meshes)) return true;
  for (const distance of [0.75, 1.2, 1.65])
    for (let i = 0; i < 12; i++) {
      const angle = wallYaw + (i * Math.PI) / 6;
      const nx = x + Math.sin(angle) * distance;
      const nz = z + Math.cos(angle) * distance;
      if (game.solid(nx, nz, 0.27)) continue;
      const y = terrainHeight(nx, nz);
      if (Math.abs(y - game.height) > 0.48) continue;
      if (visible(camera, new T.Vector3(nx, y + 0.09, nz), meshes)) return true;
    }
  return false;
}

for (const high of [false, true]) {
  const quality = high ? "high" : "low";
  test(`${quality} · Yanwu alley keeps the walker and walking surface visible through contact and retreat`, async () => {
    const { game, scene } = district(high);
    const parts = nearby([scene, await model]);
    const sill = wallPoint(1.8966, 0.48);
    const grade = terrainHeight(sill.x, sill.z);
    expect(game.solid(sill.x, sill.z, 0.02, 20.09 - grade)).toBe(true);
    expect(game.solid(sill.x, sill.z, 0.02, 19.9 - grade)).toBe(false);
    expect(game.solid(sill.x, sill.z, 0.02, 20.2 - grade)).toBe(false);
    const insideLip = wallPoint(1.8966, 0.854);
    const outsideLip = wallPoint(1.8966, 0.861);
    expect(game.clearFootstep(insideLip.x, insideLip.z)).toBe(false);
    expect(game.clearFootstep(outsideLip.x, outsideLip.z)).toBe(true);
    for (const aspect of aspects) {
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      let chase = chaseState({ matches: false });
      const last = new T.Vector3();
      const frame = (label: string, checkStep = true, checkGround = true) => {
        last.copy(camera.position);
        follow(game, camera, chase, dt);
        camera.updateMatrixWorld();
        const eye = camera.position;
        const { x, z } = game.player;
        const lane = yanwuSightAt(x, z);
        const state = JSON.stringify({
          label,
          aspect,
          x,
          z,
          eye,
          view: game.view,
          boom: chase.narrowEye,
        });
        if (lane && chemistryLensBlocked(lane.bounds, eye.x, eye.y, eye.z, 0.12))
          throw Error(`Lens at wall or sill · ${state}`);
        expect(game.solid(x, z, 0.34)).toBe(false);
        expect(game.solid(eye.x, eye.z, 0.12, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
        expect(game.closeCamera).toBe(false);
        expect(eye.y - game.height).toBeLessThan(2.65);
        expect(camera.getWorldDirection(new T.Vector3()).y).toBeGreaterThan(-0.66);
        if (checkStep && eye.distanceTo(last) >= 0.46)
          throw Error(`Camera jump · ${state} ${eye.distanceTo(last)}`);
        for (const height of [1.32, 1.67])
          if (!visible(camera, new T.Vector3(x, game.height + height, z), parts))
            throw Error(`Hidden walker · ${height} ${state}`);
        if (checkGround && !hasVisibleGround(game, camera, parts))
          throw Error(`Hidden ground · ${state}`);
      };

      for (const pose of [oldContact, oldStop]) {
        for (const sense of [-1, 1]) {
          if (pose === oldStop) {
            expect(game.solid(pose.x, pose.z, 0.34)).toBe(true);
            // Restore the reviewer's exact saved position. The graded sill now
            // occupies it, so only the resolved outdoor landing can be walked.
            game.restore({
              ...game.snapshot(),
              player: { x: pose.x, z: pose.z, yaw: pose.view },
              view: pose.view,
              pitch: pose.pitch,
              visited: [0, 1],
            });
            expect([...game.visited]).toEqual([0, 1]);
            expect(Math.hypot(game.player.x - pose.x, game.player.z - pose.z)).toBeLessThan(1.05);
            expect(wallGap(game.player.x, game.player.z)).toBeGreaterThan(0.857);
            expect(game.clearFootstep(game.player.x, game.player.z)).toBe(true);
          } else locate(game, pose);
          chase = chaseState({ matches: false });
          frame("archived pose", false);
          for (let degree = 1; degree <= 360; degree++) {
            const view = pose.view + (sense * degree * Math.PI) / 180;
            game.view = view;
            frame(`orbit ${sense} ${degree}`, true, degree % 8 === 0);
            expect(game.view).toBe(view);
            expect(game.pitch).toBe(pose.pitch);
          }
        }
      }

      locate(game, start);
      chase = chaseState({ matches: false });
      frame("navigation arrival", false);
      const relocation = game.relocations;
      Object.assign(game, toward);
      for (let i = 0; i < 46; i++) frame(`aim at wall ${i}`);
      const move = (forward: number, count: number) => {
        for (let i = 0; i < count; i++) {
          game.tick(dt, 0, forward, false, false);
          frame(`movement ${forward} ${i}`);
        }
      };
      move(1, 98);
      const impact = { ...game.player };
      move(1, 30);
      expect(Math.hypot(game.player.x - impact.x, game.player.z - impact.z)).toBeLessThan(0.03);
      move(0, 12);
      expect(game.speed).toBeLessThan(0.08);
      expect(wallGap(game.player.x, game.player.z)).toBeGreaterThan(0.55);
      expect(wallGap(game.player.x, game.player.z)).toBeLessThan(0.57);
      const atWall = { ...game.player };
      for (let i = 1; i <= 60; i++) {
        game.view = toward.view + ((dragged.view - toward.view) * i) / 60;
        game.pitch = toward.pitch + ((dragged.pitch - toward.pitch) * i) / 60;
        frame(`drag ${i}`);
      }
      expect(game.player).toEqual(atWall);
      expect(game.view).toBeCloseTo(dragged.view, 8);
      expect(game.pitch).toBeCloseTo(dragged.pitch, 8);
      move(-1, 111);
      expect(Math.hypot(game.player.x - atWall.x, game.player.z - atWall.z)).toBeGreaterThan(0.19);
      expect(game.clearFootstep(game.player.x, game.player.z)).toBe(true);
      expect(game.solid(oldStop.x, oldStop.z, 0.34)).toBe(true);
      move(0, 38);

      const stopped = { ...game.player };
      game.recenter();
      game.view = game.player.yaw = Math.atan2(-1489.85 - stopped.x, stopped.z + 837.15);
      game.pitch = 0;
      for (let i = 0; i < 38; i++) frame(`C ${i}`);
      move(-1, 180);
      expect(wallGap(game.player.x, game.player.z)).toBeGreaterThan(6);
      expect(
        visible(camera, new T.Vector3(game.player.x, game.height + 0.1, game.player.z), parts),
      ).toBe(true);

      const facingWall = game.view;
      for (let i = 1; i <= 55; i++) {
        game.view = facingWall + ((wallYaw - facingWall) * i) / 55;
        frame(`aim at exit ${i}`);
      }
      for (let i = 0; i < 440 && yanwuSightAt(game.player.x, game.player.z); i++) {
        game.tick(dt, 0, 1, false, false);
        frame(`walk out of lane ${i}`);
      }
      expect(yanwuSightAt(game.player.x, game.player.z)).toBeUndefined();
      move(0, 25);
      expect(chase.narrowEye).toBeUndefined();
      expect(game.relocations).toBe(relocation);
      const view = game.view;
      for (let i = 1; i <= 55; i++) {
        game.view = view + (0.44 * i) / 55;
        frame(`free view ${i}`);
      }
      for (let i = 0; i < 48; i++) frame(`settle ${i}`);
      const direction = camera.getWorldDirection(new T.Vector3());
      const yaw = Math.atan2(direction.x, -direction.z);
      expect(
        Math.abs(Math.atan2(Math.sin(yaw - game.view), Math.cos(yaw - game.view))),
      ).toBeLessThan(0.05);
    }
  }, 60000);
}
