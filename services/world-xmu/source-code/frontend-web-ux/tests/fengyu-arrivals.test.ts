import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { entrances } from "../src/pages/home/college-steps";
import { fengyuArrival, fengyuArrivalAt } from "../src/pages/home/fengyu-arrivals";
import { hallFlights } from "../src/pages/home/fengyu-plan";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const approaches = [
  {
    key: "b382448",
    start: { x: -446.37, z: -67.97 },
    height: hallFlights[0]!.top + 2.4,
    approachRise: 0.95,
  },
  { key: "b382446", start: { x: -458.23, z: -18.88 }, height: 19.5, approachRise: 0.08 },
  {
    key: "b382411",
    start: { x: -581.54, z: 44.76 },
    height: terrainHeight(entrances.nanguang[0], entrances.nanguang[1]) + 4.31,
    approachRise: 0.42,
  },
];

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
      // Use the production terrain, exterior geometry and movement collision.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

async function stockModel() {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  return scene;
}

function sightLines(roots: T.Object3D[], camera: T.PerspectiveCamera, target: T.Vector3) {
  const area = new T.Box3().setFromPoints([camera.position, target]).expandByScalar(2.25);
  const direction = target.clone().sub(camera.position);
  const ray = new T.Raycaster(
    camera.position,
    direction.normalize(),
    0,
    camera.position.distanceTo(target) + 2.25,
  );
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  const candidates: T.Mesh[] = [];
  for (const root of roots) {
    root.traverse((child) => {
      if (!(child instanceof T.Mesh) || !child.visible) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox!;
      if (!(child instanceof T.InstancedMesh)) {
        if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(area))
          candidates.push(child);
        return;
      }
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
        if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(area)) continue;
        const part = new T.Mesh(child.geometry, child.material);
        part.matrixWorld.copy(matrix);
        candidates.push(part);
      }
    });
  }
  return ray.intersectObjects(candidates, false)[0]?.point;
}

test("the approach hints stay outside the restroom, parcel point and far side of Nanguang", () => {
  for (const { key } of approaches) {
    const arrival = fengyuArrival(key)!;
    expect(fengyuArrivalAt(...arrival.walk)).toBe(key);
    expect(fengyuArrivalAt(...arrival.look)).toBe(key);
    expect(arrival.access.hint).toContain("实地");
  }
  expect(fengyuArrivalAt(-445.1, -68.4)).toBeUndefined();
  expect(fengyuArrivalAt(-422.8, -44.6)).toBeUndefined();
  expect(fengyuArrivalAt(-616.35, 48.63)).toBeUndefined();
  expect(fengyuArrival("p389945")).toBeUndefined();
});

test("both graphics settings guide each archived approach to a visible exterior without a jump", async () => {
  const model = await stockModel();
  for (const high of [false, true]) {
    const { game, scene } = district(high);
    for (const { key, start, height, approachRise } of approaches) {
      const {
        walk: [x, z],
        look: [u, v],
        pitch,
      } = fengyuArrival(key)!;
      const stop = { x, z };
      const look = { x: u, z: v };
      expect(game.walkTo(start, 0)).toBe(true);
      expect(distance(game.player, start)).toBeLessThan(0.01);
      const relocations = game.relocations;
      const visits = game.snapshot().visited;
      const guide = new WalkingGuide(game, stop, true);
      for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      for (let i = 0; i < 4000 && distance(game.player, stop) >= 0.4 && guide.following; i++) {
        const motion = guide.steer(0, 1, dt, false);
        game.tick(dt, motion?.x ?? 0, motion?.y ?? 1, false, false);
        guide.update();
      }
      guide.dispose();
      game.faceArrival(look, 0, pitch);
      for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
      expect(distance(game.player, stop)).toBeLessThan(0.4);
      expect(game.relocations).toBe(relocations);
      expect(game.snapshot().visited).toEqual(visits);
      expect(game.view).toBeCloseTo(Math.atan2(u - game.player.x, game.player.z - v), 5);
      expect(fengyuArrivalAt(game.player.x, game.player.z)).toBe(key);

      const feature = new T.Vector3(u, height, v);
      for (const aspect of [1360 / 800, 390 / 844]) {
        const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
        follow(game, camera, chaseState({ matches: false }), dt);
        camera.updateMatrixWorld();
        const screen = feature.clone().project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(0.78);
        expect(Math.abs(screen.y)).toBeLessThan(0.83);
        const hit = sightLines([scene, model], camera, feature);
        if (!hit || hit.distanceTo(feature) > 2.25)
          throw new Error(`${key} · aspect ${aspect} · sightline hit ${JSON.stringify(hit)}`);
      }

      // Walk to the model boundary, then back out along the same clear way.
      expect(game.walkTo(stop, Math.atan2(u - x, z - v))).toBe(true);
      const boundaryRelocations = game.relocations;
      const street = { ...game.player };
      const below = game.height;
      for (let i = 0; i < 260; i++) game.tick(dt, 0, 1, false, false);
      expect(game.height - below).toBeGreaterThan(approachRise);
      expect(distance(game.player, look)).toBeLessThan(0.85);
      expect(game.speed).toBeLessThan(0.08);
      for (let i = 0; i < 260 && distance(game.player, street) > 0.6; i++)
        game.tick(dt, 0, -1, false, false);
      expect(distance(game.player, street)).toBeLessThan(0.61);
      expect(Math.abs(game.height - below)).toBeLessThan(0.15);
      expect(game.relocations).toBe(boundaryRelocations);
    }
  }
}, 15000);
