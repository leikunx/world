import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, type Point } from "../src/pages/home/game";
import { labApproach, labEntrances, labWalk } from "../src/pages/home/lab-approach";
import { labSigns } from "../src/pages/home/lab-signs";
import { worldSections } from "../src/pages/home/scenery";
import { walkingRoute } from "../src/pages/home/walking-route";

const lingfeng = { key: "b389842", x: -693.6, z: -688.85, yaw: -0.3829670021, setback: 7 };
const reviewStarts: Record<string, Point> = {
  b389845: { x: -797.79, z: -725.6 },
  b389848: { x: -705.24, z: -748.19 },
  b393349: { x: -662.32, z: -804.75 },
};

function district(high: boolean) {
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
  const scene = new T.Scene();
  const game = new Game();
  try {
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Drain the live district to retain terrain, scenery and collision.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { scene, game };
}

let model: Promise<T.Group> | undefined;
function loadModel() {
  return (model ??= (async () => {
    const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
    gradeBuildings(scene);
    scene.updateMatrixWorld();
    return scene;
  })());
}

function local(frame: { x: number; z: number; yaw: number }, depth: number, width = 0): Point {
  const { x, z, yaw } = frame;
  return {
    x: x + Math.sin(yaw) * depth + Math.cos(yaw) * width,
    z: z + Math.cos(yaw) * depth - Math.sin(yaw) * width,
  };
}

function nearbyParts(roots: T.Object3D[], sign: T.Vector3) {
  const near = new T.Box3().setFromCenterAndSize(sign, new T.Vector3(24, 9, 24));
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  const parts: T.Mesh[] = [];
  for (const root of roots)
    root.traverse((child) => {
      if (!(child instanceof T.Mesh)) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox!;
      if (!(child instanceof T.InstancedMesh)) {
        if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(near)) parts.push(child);
        return;
      }
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
        if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(near)) continue;
        const part = new T.Mesh(child.geometry, child.material);
        part.matrixWorld.copy(matrix);
        parts.push(part);
      }
    });
  return parts;
}

for (const high of [false, true])
  test(`${high ? "high" : "low"} · lab entrances are reachable, distinguishable and visible`, async () => {
    const { scene, game } = district(high);
    const plaques = new T.Scene();
    labSigns(new Campus(plaques, game, high));
    const buildings = await loadModel();
    scene.updateMatrixWorld(true);
    for (const entry of [...labEntrances, lingfeng]) {
      const { key, yaw, setback } = entry;
      const arrival = labWalk(key);
      const stop = local(entry, setback);
      if (arrival) {
        expect(arrival.walk).toEqual([stop.x, stop.z]);
        const door = local(entry, 0.67);
        expect(arrival.look).toEqual([door.x, door.z]);
        expect(labApproach(stop.x, stop.z)).toBe(key);
        for (const p of [local(entry, -1), local(entry, 4, 4), local(entry, 10)])
          expect(labApproach(p.x, p.z)).toBeUndefined();
        expect(game.teleport(reviewStarts[key]!)).toBe(true);
        const planning = walkingRoute(game, stop);
        let result = planning.next();
        while (!result.done) result = planning.next();
        expect(result.value?.at(-1)).toMatchObject(stop);
      }
      expect(game.solid(stop.x, stop.z, 0.34)).toBe(false);
      expect(game.teleport(stop, -yaw, arrival?.pitch ?? -0.13)).toBe(true);
      const plaque = plaques.getObjectByName(key) as T.Mesh;
      const parts = nearbyParts([scene, buildings], plaque.position);
      const camera = new T.PerspectiveCamera(61, 1.7, 0.12, 2400);
      for (const firstPerson of [true, false]) {
        game.firstPerson = firstPerson;
        const chase = chaseState({ matches: true });
        for (let i = 0; i < 30; i++) follow(game, camera, chase, 1 / 60);
        camera.updateMatrixWorld();
        const screen = plaque.position.clone().project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(0.9);
        expect(Math.abs(screen.y)).toBeLessThan(0.9);
        const ray = plaque.position.clone().sub(camera.position);
        const occlusion = new T.Raycaster(
          camera.position,
          ray.clone().normalize(),
          0,
          ray.length() - 0.02,
        );
        expect(occlusion.intersectObjects(parts, false)).toHaveLength(0);
      }
      for (let i = 0; i < 220; i++) game.tick(1 / 60, 0, 1, false, false);
      const depth =
        (game.player.x - entry.x) * Math.sin(yaw) + (game.player.z - entry.z) * Math.cos(yaw);
      expect(depth).toBeGreaterThan(0.67);
      expect(depth).toBeLessThan(1.4);
      if (arrival) expect(labApproach(game.player.x, game.player.z)).toBe(key);
      for (let i = 0; i < 180; i++) game.tick(1 / 60, 0, -1, false, false);
      expect(Math.hypot(game.player.x - entry.x, game.player.z - entry.z)).toBeGreaterThan(setback);
    }
  });
