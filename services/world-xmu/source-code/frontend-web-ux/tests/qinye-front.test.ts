import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { distanceToSegment, map, type Pair } from "../src/pages/home/geography";
import {
  qinyeArrivalShoulder,
  qinyeAt,
  qinyeDiningKey,
  qinyeFrame,
  qinyeFront,
  qinyeKey,
  qinyeName,
  qinyeRestroomKey,
  qinyeStairKey,
  qinyeStairStart,
  qinyeStairVisit,
  qinyeStandardView,
  qinyeVisit,
} from "../src/pages/home/qinye-front";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const point = ([x, z]: Pair) => ({ x, z });
const start = point(qinyeFront.walk);
const entrance = point(qinyeFront.look);
const [east, south, angle] = qinyeFrame;
const base = terrainHeight(east, south);
const sin = Math.sin(angle);
const cos = Math.cos(angle);
const at = (u: number, y: number, v: number) =>
  new T.Vector3(east + u * cos + v * sin, base + y, south - u * sin + v * cos);

function district() {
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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  const scene = new T.Scene();
  try {
    for (const _ of worldSections(scene, game, true, new T.CanvasTexture(canvas))) {
      // Load the same walking surfaces, collisions and models as the game.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

test("dining, exterior references and stairs keep distinct arrival descriptions", () => {
  expect(qinyeVisit(qinyeKey)).toBe(qinyeFront);
  expect(qinyeVisit(qinyeDiningKey)).toBe(qinyeFront);
  expect(qinyeVisit(qinyeRestroomKey)).toMatchObject({
    walk: qinyeFront.walk,
    look: qinyeFront.look,
    pitch: qinyeFront.pitch,
    noStamp: true,
    access: { label: "勤业餐厅楼外参考点", hint: expect.stringContaining("入口位置待核") },
  });
  expect(qinyeName(qinyeRestroomKey)).toBe("勤业餐厅楼外参考点");
  expect(qinyeVisit(qinyeStairKey)).toBe(qinyeStairVisit);
  expect(distance(start, point(qinyeStairVisit.walk))).toBeGreaterThan(30);
  expect(qinyeAt(...qinyeFront.walk)).toBe(qinyeKey);
  expect(qinyeAt(...qinyeStairVisit.walk)).toBe(qinyeKey);
  expect(qinyeAt(-425.93, -423.44)).toBeUndefined();
  expect(qinyeArrivalShoulder(...qinyeFront.walk)).toBeCloseTo(0.85, 5);
  expect(qinyeArrivalShoulder(...qinyeStairVisit.walk)).toBe(0);
});

test("three reviewer approaches walk to the forecourt and yield the lens to manual look", () => {
  const { game } = district();
  const road = map.roads.find(([id]) => id === 167145465)!;
  const fromRoad = Math.min(
    ...road[3].slice(1).map((p, i) => distanceToSegment(start.x, start.z, road[3][i]!, p)),
  );
  expect(fromRoad).toBeGreaterThan(road[1] / 2 + 1.5);
  expect(game.solid(start.x, start.z, 0.65)).toBe(false);

  for (const origin of [
    { x: -541.39, z: -376.91 }, // Furong 3.
    { x: -396.44, z: -456.79 }, // Qinye 4.
    { x: -425.93, z: -423.44 }, // Building 33629.
  ]) {
    expect(game.walkTo(origin, 0)).toBe(true);
    expect(distance(game.player, origin)).toBeLessThan(0.01);
    const relocations = game.relocations;
    const guide = new WalkingGuide(game, { ...start, entrance, pitch: qinyeFront.pitch }, true);
    for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 2700 && guide.following && distance(game.player, start) >= 0.35; i++) {
      const movement = guide.steer(0, 1, dt, false);
      game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, true, false);
      if (i % 5 === 0) guide.update();
    }
    expect(distance(game.player, start)).toBeLessThan(0.35);
    expect(game.walkingOnGround).toBe(true);
    expect(game.relocations).toBe(relocations);
    expect(qinyeAt(game.player.x, game.player.z)).toBe(qinyeKey);

    game.faceArrival(entrance, 0, qinyeFront.pitch);
    for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
    const heading = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
    expect(Math.cos(game.view - heading)).toBeCloseTo(1, 4);
    expect(game.pitch).toBeCloseTo(qinyeFront.pitch, 3);
    game.manualView = 0.5;
    game.view += 0.24;
    game.tick(dt, 0, 0, false, false);
    expect(Math.cos(game.view - heading - 0.24)).toBeCloseTo(1, 3);
  }
});

test("the separate preview starts at ground level and faces up the stair axis", () => {
  const { game } = district();
  const [start, heading, pitch] = qinyeStairStart;
  const look = point(qinyeStairVisit.look);
  expect(Math.cos(heading - Math.atan2(look.x - start.x, start.z - look.z))).toBeCloseTo(1, 5);
  expect(game.walkTo(start, heading, pitch)).toBe(true);
  expect(game.walkingOnGround).toBe(true);
  const lifts = new Set<number>();
  const relocations = game.relocations;
  for (let i = 0; i < 180; i++) {
    game.tick(dt, 0, 1, false, false);
    if (game.footSupport?.deck.count) lifts.add(game.footSupport.y);
  }
  expect(lifts.size).toBeGreaterThan(4);
  expect(game.height).toBeGreaterThan(base + 0.8);
  expect(game.relocations).toBe(relocations);
});

function frontMeshes(scene: T.Scene) {
  const area = new T.Box3(new T.Vector3(-510, 8, -430), new T.Vector3(-434, 35, -362));
  const parts: T.Mesh[] = [];
  const bounds = new T.Box3();
  const matrix = new T.Matrix4();
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || child.userData.ground || !child.visible) return;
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

function inView(
  camera: T.PerspectiveCamera,
  target: T.Vector3,
  parts: T.Mesh[],
  margin: number,
  avatar: T.Box3[] = [],
) {
  const projection = target.clone().project(camera);
  expect(Math.abs(projection.x)).toBeLessThan(0.995);
  expect(Math.abs(projection.y)).toBeLessThan(0.87);
  const ray = target.clone().sub(camera.position);
  const cast = new T.Raycaster(camera.position, ray.clone().normalize(), 0, ray.length() - margin);
  const occlusions = cast.intersectObjects(parts, false).map((contact) => contact.point.toArray());
  expect(occlusions).toEqual([]);
  expect(avatar.some((part) => cast.ray.intersectsBox(part))).toBe(false);
  return projection;
}

function avatarClearance(game: Game) {
  const { x, z } = game.player;
  const y = game.height;
  return [
    new T.Box3(new T.Vector3(x - 0.35, y, z - 0.35), new T.Vector3(x + 0.35, y + 1.58, z + 0.35)),
    new T.Box3(
      new T.Vector3(x - 0.21, y + 1.58, z - 0.21),
      new T.Vector3(x + 0.21, y + 1.93, z + 0.21),
    ),
  ];
}

function foreground(camera: T.PerspectiveCamera, parts: T.Mesh[]) {
  for (const x of [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]) {
    for (const y of [-0.15, 0.15, 0.45, 0.75]) {
      const ray = new T.Vector3(x, y, 0.8).unproject(camera).sub(camera.position).normalize();
      expect(
        new T.Raycaster(camera.position, ray, 0, 9).intersectObjects(parts, false),
      ).toHaveLength(0);
    }
  }
}

test("landscape and portrait show both signs and the stair in one model view", async () => {
  const { game, scene } = district();
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);
  const parts = frontMeshes(scene);
  const centers = [at(0, 7.51, 16.5), at(0, 5.83, 16.5)];
  const signs = centers.map(
    (p) =>
      parts.find((m) => m.geometry instanceof T.PlaneGeometry && m.position.distanceTo(p) < 0.01)!,
  );
  expect(signs.every(Boolean)).toBe(true);
  const signSamples = signs.flatMap((mesh) => {
    const { width, height } = (mesh.geometry as T.PlaneGeometry).parameters;
    return [-0.42, 0, 0.42].flatMap((u) =>
      [-0.32, 0.32].map((v) =>
        new T.Vector3(width * u, height * v, 0).applyMatrix4(mesh.matrixWorld),
      ),
    );
  });
  const flight = [at(8.26, 4.945, 19.445), at(12.66, 2.74, 18.95), at(16.31, 0.9, 18.95)];
  const [x, y, z, tx, ty, tz, fov] = qinyeStandardView;
  for (const aspect of [1360 / 800, 412 / 870, 375 / 664]) {
    const framedFov =
      aspect >= 1.08
        ? fov
        : Math.min(
            98,
            (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * (1.08 / aspect)),
          );
    const fixed = new T.PerspectiveCamera(framedFov, aspect, 0.12, 800);
    fixed.position.set(x, y, z);
    fixed.lookAt(tx, ty, tz);
    fixed.updateMatrixWorld(true);
    for (const target of signSamples) inView(fixed, target, parts, 0.04);
    for (const target of flight) inView(fixed, target, parts, 0.14);

    const heading = Math.atan2(entrance.x - start.x, start.z - entrance.z);
    for (const firstPerson of [true, false]) {
      expect(game.walkTo(start, heading, qinyeFront.pitch)).toBe(true);
      game.firstPerson = firstPerson;
      const camera = new T.PerspectiveCamera(61, aspect, 0.12, 800);
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      const avatar = firstPerson ? [] : avatarClearance(game);
      const title = signSamples
        .map((target) => inView(camera, target, parts, 0.04, avatar))
        .slice(0, 6);
      const stairs = flight.map((target) => inView(camera, target, parts, 0.14, avatar));
      if (aspect > 1 && !firstPerson) {
        expect(
          Math.max(...title.map(({ x }) => x)) - Math.min(...title.map(({ x }) => x)),
        ).toBeGreaterThan(0.16);
        expect(stairs[0]!.y - stairs[2]!.y).toBeGreaterThan(0.25);
        foreground(camera, parts);
      }
    }
  }
});
