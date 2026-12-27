import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chemistryLensBlocked } from "../src/pages/home/chemistry-camera";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { terrainHeight } from "../src/pages/home/relief";
import { taiwanFrame, taiwanSightAt } from "../src/pages/home/taiwan-camera";
import { taiwanFront } from "../src/pages/home/taiwan-front";

const dt = 1 / 60;
const aspects = [1360 / 800, 390 / 844];
const read = { x: -995.83, z: -341.28, view: 0.317436431753566, pitch: -0.18 };
const column = { x: -994.65, z: -351.57, view: 1.5924364, pitch: -0.08 };
const [baseX, baseZ, facadeYaw] = taiwanFrame;
const baseY = terrainHeight(baseX, baseZ);
const c = Math.cos(facadeYaw);
const s = Math.sin(facadeYaw);

function porchPoint(u: number, v: number, h = 0) {
  return new T.Vector3(baseX + u * c + v * s, baseY + h, baseZ - u * s + v * c);
}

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
    new T.Vector3(baseX, 10, baseZ),
    new T.Vector3(33, 12, 24),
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

function locate(game: Game, pose: typeof read) {
  expect(game.teleport(pose, pose.view, pose.pitch)).toBe(true);
  Object.assign(game, { view: pose.view, pitch: pose.pitch, manualView: 100, closeCamera: false });
}

function visible(camera: T.PerspectiveCamera, point: T.Vector3, meshes: T.Mesh[], label: string) {
  const screen = point.clone().project(camera);
  if (!screen.toArray().every((value) => Math.abs(value) < 1))
    throw Error(`Outside frame · ${label} ${JSON.stringify(screen)}`);
  const direction = point.clone().sub(camera.position);
  const ray = new T.Raycaster(
    camera.position,
    direction.clone().normalize(),
    0,
    direction.length() - 0.025,
  );
  const hit = ray.intersectObjects(meshes, false)[0];
  if (hit) throw Error(`Blocked view · ${label} ${JSON.stringify(hit.point)}`);
}

function readFacade(camera: T.PerspectiveCamera, meshes: T.Mesh[]) {
  // The model tucks the top of the panel behind the eave at 4.19 m.
  for (const u of [-2.46, 2.46])
    for (const y of [3.655, 4.16])
      visible(camera, porchPoint(u, 1.81, y), meshes, "inscription corner");
  for (let glyph = -4; glyph <= 4; glyph++)
    visible(camera, porchPoint(glyph * 0.51, 1.81, 3.94), meshes, "inscription glyph");
  const door = porchPoint(0, 1.72, 1.95);
  visible(camera, door, meshes, "entrance centre");
  const plane = new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(s, 0, c), door);
  const ray = new T.Ray(camera.position, camera.getWorldDirection(new T.Vector3()));
  const center = ray.intersectPlane(plane, new T.Vector3());
  expect(center).not.toBeNull();
  expect(Math.abs((center!.x - baseX) * c - (center!.z - baseZ) * s)).toBeLessThan(1.81);
  expect(center!.y - baseY).toBeGreaterThan(0.45);
  expect(center!.y - baseY).toBeLessThan(3.64);
  visible(camera, center!, meshes, "camera centre through entrance");
}

for (const high of [false, true]) {
  const quality = high ? "high" : "low";
  test(`${quality} · Taiwan camera keeps the walker visible at the red doors and under the eave`, async () => {
    const { game, scene } = district(high);
    const parts = nearby([scene, await model]);
    for (const aspect of aspects) {
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      let chase = chaseState({ matches: false });
      const last = new T.Vector3();
      const frame = (label: string, checkStep = true) => {
        last.copy(camera.position);
        follow(game, camera, chase, dt);
        camera.updateMatrixWorld();
        const eye = camera.position;
        const { x, z } = game.player;
        const bounds = taiwanSightAt(x, z);
        const state = JSON.stringify({
          label,
          aspect,
          x,
          z,
          eye,
          view: game.view,
          reach: chase.narrowEye?.reach,
        });
        if (bounds && chemistryLensBlocked(bounds, eye.x, eye.y, eye.z, 0.12))
          throw Error(`Porch lens clearance · ${state}`);
        expect(game.solid(eye.x, eye.z, 0.12, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
        expect(game.closeCamera).toBe(false);
        expect(eye.y - game.height).toBeLessThan(2.65);
        expect(camera.getWorldDirection(new T.Vector3()).y).toBeGreaterThan(-0.66);
        if (checkStep && eye.distanceTo(last) >= 0.42) throw Error(`Camera jump · ${state}`);
        for (const height of [1.32, 1.67])
          visible(camera, new T.Vector3(x, game.height + height, z), parts, state);
      };

      locate(game, read);
      frame("clear reading position", false);
      readFacade(camera, parts);

      const [x, z] = taiwanFront.walk;
      const [lookX, lookZ] = taiwanFront.look;
      locate(game, { x, z, view: Math.atan2(lookX - x, z - lookZ), pitch: taiwanFront.pitch });
      expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeLessThan(0.03);
      frame("navigation arrival facing the door", false);
      readFacade(camera, parts);

      for (const sense of [-1, 1]) {
        locate(game, column);
        expect(Math.hypot(game.player.x - column.x, game.player.z - column.z)).toBeLessThan(0.62);
        expect(game.footSupport).toBeDefined();
        chase = chaseState({ matches: false });
        frame("recovered column position", false);
        for (let degree = 1; degree <= 360; degree++) {
          const view = column.view + (sense * degree * Math.PI) / 180;
          game.view = view;
          frame(`turn ${sense} ${degree}`);
          expect(game.view).toBe(view);
          expect(game.pitch).toBe(column.pitch);
        }
      }

      const approach = porchPoint(0, 7.25);
      locate(game, { x: approach.x, z: approach.z, view: -facadeYaw, pitch: -0.11 });
      chase = chaseState({ matches: false });
      frame("street approach", false);
      const relocation = game.relocations;
      const move = (forward: number, sprint: boolean, frames: number) => {
        for (let i = 0; i < frames; i++) {
          game.tick(dt, 0, forward, sprint, false);
          frame(`steps ${forward} ${i}`);
        }
      };
      move(1, true, 145);
      expect(game.footSupport).toBeDefined();
      expect(game.speed).toBeLessThan(0.08);
      move(0, false, 24);
      const stopped = { ...game.player };
      const doorStop = porchPoint(0, 1.72);
      expect(Math.hypot(doorStop.x - stopped.x, doorStop.z - stopped.z)).toBeLessThan(0.12);
      move(-1, false, 105);
      expect(Math.hypot(game.player.x - stopped.x, game.player.z - stopped.z)).toBeGreaterThan(3);
      expect(game.relocations).toBe(relocation);
    }
  }, 15000);
}
