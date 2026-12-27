import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import {
  policeApproach,
  policeFront,
  policeKey,
  policeName,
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
      if (
        !(child instanceof T.Mesh) ||
        !child.visible ||
        child.name === policeKey ||
        child.name === `${policeKey}-access`
      )
        return;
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

async function avatarBounds(name: string) {
  const file = Bun.file(new URL("../public/assets/" + name + ".glb", import.meta.url));
  const { scene, animations } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  const mixer = new T.AnimationMixer(scene);
  const idle = animations.find((clip) => clip.name === "Idle")!;
  mixer.clipAction(idle).play();
  const bounds = new T.Box3();
  for (let i = 0; i < 12; i++) {
    mixer.setTime((i * idle.duration) / 12);
    scene.updateMatrixWorld(true);
    bounds.union(new T.Box3().setFromObject(scene, true));
  }
  return bounds;
}

const avatars = Promise.all([avatarBounds("hero"), avatarBounds("changfeng")]);

function avatarTop(bounds: T.Box3, game: Game, camera: T.PerspectiveCamera) {
  const actor = new T.Object3D();
  actor.position.set(game.player.x, game.height + 0.022, game.player.z);
  actor.rotation.y = Math.PI - game.player.yaw;
  actor.updateMatrixWorld();
  return Math.max(
    ...[bounds.min.x, bounds.max.x].flatMap((x) =>
      [bounds.min.z, bounds.max.z].map(
        (z) => actor.localToWorld(new T.Vector3(x, bounds.max.y, z)).project(camera).y,
      ),
    ),
  );
}

function signCorners(sign: T.Mesh<T.PlaneGeometry>) {
  const { width, height } = sign.geometry.parameters;
  return [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => sign.localToWorld(new T.Vector3((x * width) / 2, (y * height) / 2, 0))),
  );
}

function route(game: Game, to: Point) {
  const planner = walkingRoute(game, to);
  let result = planner.next();
  while (!result.done) result = planner.next();
  return result.value;
}

function followTo(game: Game, stop: WalkTarget) {
  const guide = new WalkingGuide(game, stop, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const dt = 1 / 60;
  const relocations = game.relocations;
  for (let i = 0; i < 65 / dt && guide.following && distance(game.player, stop) >= 0.4; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    if (!game.walkingOnGround) throw Error("Left the street at " + JSON.stringify(game.player));
  }
  expect(distance(game.player, stop)).toBeLessThan(0.4);
  game.faceArrival(stop.entrance!, 0, stop.pitch!);
  for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
  expect(game.framingArrival).toBe(true);
  expect(game.relocations).toBe(relocations);
}

function checkViews(
  game: Game,
  signs: T.Mesh<T.PlaneGeometry>[],
  parts: T.Mesh[],
  bounds: T.Box3[],
) {
  for (const [i, character] of (["lanyu", "changfeng"] as const).entries()) {
    game.character = character;
    for (const aspect of [16 / 9, 9 / 16]) {
      for (const firstPerson of [true, false]) {
        game.firstPerson = firstPerson;
        const camera = new T.PerspectiveCamera(61, aspect, 0.12, 2400);
        const chase = chaseState({ matches: true });
        for (let i = 0; i < 30; i++) follow(game, camera, chase, 1 / 60);
        camera.updateMatrixWorld();
        expect(game.closeCamera).toBe(false);
        const top = firstPerson ? -Infinity : avatarTop(bounds[i]!, game, camera);
        for (const sign of signs) {
          const targets =
            firstPerson && aspect < 1 ? [sign.position] : [...signCorners(sign), sign.position];
          for (const target of targets) {
            const screen = target.clone().project(camera);
            expect(Math.abs(screen.x)).toBeLessThan(0.9);
            expect(Math.abs(screen.y)).toBeLessThan(0.9);
            if (!(screen.y > top + 0.02))
              throw Error(
                JSON.stringify({ character, aspect, firstPerson, screenY: screen.y, top }),
              );
            const ray = target.clone().sub(camera.position);
            const length = ray.length();
            const sight = new T.Raycaster(camera.position, ray.normalize(), 0, length - 0.02);
            expect(sight.intersectObjects(parts, false)).toHaveLength(0);
          }
        }
      }
    }
  }
  game.character = "lanyu";
  game.firstPerson = false;
}

function checkRelease(game: Game, stop: WalkTarget) {
  const dt = 1 / 60;
  for (const manual of [false, true]) {
    expect(game.walkTo(stop, -yaw, stop.pitch)).toBe(true);
    const camera = new T.PerspectiveCamera(61, 9 / 16);
    const chase = chaseState({ matches: false });
    follow(game, camera, chase, dt);
    const tilt = chase.policeTilt;
    expect(tilt).toBeGreaterThan(0.6);
    if (manual) {
      game.manualView = 1;
      game.view += 0.32;
      game.pitch -= 0.08;
    } else game.tick(dt, 0, -1, true, false);
    const { view, pitch } = game;
    follow(game, camera, chase, dt);
    expect(game.view).toBe(view);
    expect(game.pitch).toBe(pitch);
    expect(chase.policeTilt).toBeLessThan(tilt);
    expect(chase.policeTilt).toBeGreaterThan(tilt - 0.1);
    for (let i = 0; i < 60; i++) {
      game.tick(dt, 0, manual ? 0 : -1, false, false);
      follow(game, camera, chase, dt);
    }
    expect(chase.policeTilt).toBeLessThan(0.001);
  }
}

for (const high of [false, true])
  test(`${high ? "high" : "low"} · police exterior sign is reachable from both street directions`, async () => {
    const { scene, game } = district(high);
    const labels = new T.Scene();
    policeSigns(new Campus(labels, game, high));
    const signs = [policeKey, `${policeKey}-access`].map(
      (key) => labels.getObjectByName(key) as T.Mesh<T.PlaneGeometry>,
    );
    labels.updateMatrixWorld(true);
    const title = signs[0]!.position;
    const wall = await buildings();
    const parts = nearbyParts([scene, wall], title);
    const { walk, look, pitch } = policeWalk(policeKey)!;
    const stop: WalkTarget = {
      key: policeKey,
      name: policeName,
      x: walk[0]!,
      z: walk[1]!,
      entrance: { x: look[0]!, z: look[1]! },
      pitch,
    };
    expect(policeApproach(stop.x, stop.z)).toBe(policeKey);
    expect(policeApproach(x - outward.x * 2, z - outward.z * 2)).toBeUndefined();
    expect(policeApproach(lingfengStreet.x, lingfengStreet.z)).toBeUndefined();
    expect(Math.hypot(look[0]! - title.x, look[1]! - title.z)).toBeLessThan(1e-8);
    expect(game.solid(stop.x, stop.z, 0.8)).toBe(false);
    for (const sign of signs)
      for (const point of [sign.position, ...signCorners(sign)]) {
        const mount = new T.Raycaster(point, outward.clone().negate(), 0.008, 0.16);
        expect(mount.intersectObjects(parts, false).length).toBeGreaterThan(0);
      }

    const bounds = await avatars;
    for (const start of [materialCollege, lingfengStreet]) {
      expect(game.teleport(start)).toBe(true);
      expect(game.player).toMatchObject(start);
      followTo(game, stop);
      checkViews(game, signs, parts, bounds);
      expect(game.walkTo(stop, -yaw, pitch)).toBe(true);
      expect(route(game, start)?.at(-1)).toMatchObject(start);
    }

    checkViews(game, signs, parts, bounds);
    checkRelease(game, stop);
  });
