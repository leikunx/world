import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import {
  policeApproach,
  policeFront,
  policeKey,
  policeWalk,
} from "../src/pages/home/police-approach";
import { policeSigns } from "../src/pages/home/police-signs";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide, walkingRoute } from "../src/pages/home/walking-route";

const materialCollege = { x: -655.28, z: -690.98 };
const lingfengStreet = { x: -513.7, z: -677.9 };
const { x, z, yaw } = policeFront;
const outward = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));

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
      // Drain the live district to retain the road, retaining walls and collision.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { scene, game };
}

let model: Promise<T.Group> | undefined;
function buildings() {
  return (model ??= (async () => {
    const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
    gradeBuildings(scene);
    scene.updateMatrixWorld();
    return scene;
  })());
}

function nearbyParts(roots: T.Object3D[], sign: T.Vector3) {
  const near = new T.Box3().setFromCenterAndSize(sign, new T.Vector3(18, 8, 18));
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  const parts: T.Mesh[] = [];
  for (const root of roots)
    root.traverse((child) => {
      if (!(child instanceof T.Mesh) || !child.visible) return;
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

function route(game: Game, to: Point) {
  const planner = walkingRoute(game, to);
  let result = planner.next();
  while (!result.done) result = planner.next();
  return result.value;
}

function followTo(game: Game, stop: Point) {
  const guide = new WalkingGuide(game, stop, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const dt = 1 / 60;
  const relocations = game.relocations;
  for (let i = 0; i < 65 / dt && guide.following && distance(game.player, stop) > 0.42; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    if (!game.walkingOnGround) throw Error("Left the street at " + JSON.stringify(game.player));
  }
  expect(distance(game.player, stop)).toBeLessThan(0.42);
  expect(game.relocations).toBe(relocations);
}

for (const high of [false, true])
  test(`${high ? "high" : "low"} · police exterior sign is reachable from both street directions`, async () => {
    const { scene, game } = district(high);
    const labels = new T.Scene();
    policeSigns(new Campus(labels, game, high));
    const title = labels.getObjectByName(policeKey)!.position;
    const access = labels.getObjectByName(`${policeKey}-access`)!.position;
    const wall = await buildings();
    const parts = nearbyParts([scene, wall], title);
    const { walk, look, pitch } = policeWalk(policeKey)!;
    const stop = { x: walk[0]!, z: walk[1]! };
    expect(policeApproach(stop.x, stop.z)).toBe(policeKey);
    expect(policeApproach(x - outward.x * 2, z - outward.z * 2)).toBeUndefined();
    expect(policeApproach(lingfengStreet.x, lingfengStreet.z)).toBeUndefined();
    expect(Math.hypot(look[0]! - title.x, look[1]! - title.z)).toBeLessThan(1e-8);
    expect(game.solid(stop.x, stop.z, 0.8)).toBe(false);
    const mount = new T.Raycaster(title, outward.clone().negate(), 0, 0.16);
    expect(mount.intersectObjects(parts, false).length).toBeGreaterThan(0);

    for (const start of [materialCollege, lingfengStreet]) {
      expect(game.teleport(start)).toBe(true);
      expect(game.player).toMatchObject(start);
      followTo(game, stop);
      expect(game.teleport(stop, -yaw, pitch)).toBe(true);
      expect(route(game, start)?.at(-1)).toMatchObject(start);
    }

    const camera = new T.PerspectiveCamera(61, 1.7, 0.12, 2400);
    for (const firstPerson of [true, false]) {
      game.firstPerson = firstPerson;
      const chase = chaseState({ matches: true });
      for (let i = 0; i < 30; i++) follow(game, camera, chase, 1 / 60);
      camera.updateMatrixWorld();
      for (const label of [title, access]) {
        const screen = label.clone().project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(0.9);
        expect(Math.abs(screen.y)).toBeLessThan(0.9);
        const ray = label.clone().sub(camera.position);
        const sight = new T.Raycaster(
          camera.position,
          ray.clone().normalize(),
          0,
          ray.length() - 0.02,
        );
        expect(sight.intersectObjects(parts, false)).toHaveLength(0);
      }
    }
  });
