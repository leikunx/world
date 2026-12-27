import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { stepProfile } from "../src/pages/home/college-steps";
import {
  economicsAt,
  economicsFrame,
  economicsFront,
  economicsKey,
  economicsName,
  economicsStandardView,
  economicsVisit,
} from "../src/pages/home/economics-front";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const [x, z, angle] = economicsFrame;
const base = terrainHeight(x, z);
const sin = Math.sin(angle);
const cos = Math.cos(angle);
const at = (u: number, y: number, v: number) =>
  new T.Vector3(x + u * cos + v * sin, base + y, z - u * sin + v * cos);
const point = ([x, z]: [number, number]) => ({ x, z });
const start = point(economicsFront.walk);
const entrance = point(economicsFront.look);
const yaw = Math.atan2(entrance.x - start.x, start.z - entrance.z);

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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  const scene = new T.Scene();
  try {
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Load the ordinary outdoor collision and scene geometry.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

test("the exterior visit identifies the three arches separately from the rear and adjacent sites", () => {
  expect(economicsVisit(economicsKey)).toEqual(economicsFront);
  expect(economicsName(economicsKey)).toBe("经济楼");
  expect(economicsAt(...economicsFront.walk)).toBe(economicsKey);
  expect(economicsAt(...economicsFront.look)).toBe(economicsKey);
  for (const [x, z] of [
    [-1067.74, -553.31], // Historical rear stop at the window and shrubs.
    [-1051.85, -556.01], // Chow Institute's door on the N wing.
    [-991.22, -479.29], // Yixuan Hall's forecourt.
    [-1083, -475], // Beyond the entrance forecourt.
  ] as const)
    expect(economicsAt(x, z)).toBeUndefined();
  for (const key of ["b382400", "chow", "soe"]) expect(economicsVisit(key)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`the named stop is reachable and its steps connect to a closed door at ${high ? "high" : "low"} quality`, () => {
    const { game } = district(high);
    expect(game.solid(start.x, start.z, 0.6)).toBe(false);
    for (const [x, z] of [
      [-1160.14, -293.69], // From inside Qunxian Gate.
      [-991.22, -479.29], // From Yixuan Hall.
      [-1067.74, -553.31], // From the former target behind the building.
    ] as const) {
      expect(game.walkTo({ x, z }, 0)).toBe(true);
      const relocations = game.relocations;
      const guide = new WalkingGuide(
        game,
        { ...start, entrance, pitch: economicsFront.pitch },
        true,
      );
      for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      for (let i = 0; i < 2700 && guide.following && distance(game.player, start) >= 0.4; i++) {
        const movement = guide.steer(0, 1, dt, false);
        game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, true, false);
        if (i % 5 === 0) guide.update();
      }
      expect(distance(game.player, start)).toBeLessThan(0.4);
      expect(game.walkingOnGround).toBe(true);
      expect(economicsAt(game.player.x, game.player.z)).toBe(economicsKey);
      expect(game.relocations).toBe(relocations);
      game.faceArrival(entrance, 0, economicsFront.pitch);
      for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
      const heading = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
      expect(Math.cos(game.view - heading)).toBeCloseTo(1, 3);
      expect(game.pitch).toBeCloseTo(economicsFront.pitch, 3);
      game.manualView = 0.5;
      game.view += 0.24;
      game.tick(dt, 0, 0, false, false);
      expect(Math.cos(game.view - heading - 0.24)).toBeCloseTo(1, 3);
    }

    expect(game.walkTo(start, yaw, economicsFront.pitch)).toBe(true);
    const relocations = game.relocations;
    const heights = new Set<number>();
    for (let i = 0; i < 260; i++) {
      game.tick(dt, 0, 1, false, false);
      if (game.footSupport) heights.add(game.footSupport.y);
    }
    expect(heights.size).toBeGreaterThanOrEqual(4);
    expect(game.footSupport?.y).toBeCloseTo(base + 0.6, 3);
    expect(distance(game.player, entrance)).toBeLessThan(1);
    expect(economicsAt(game.player.x, game.player.z)).toBe(economicsKey);
    for (let i = 0; i < 240 && distance(game.player, start) > 1.2; i++)
      game.tick(dt, 0, -1, false, false);
    expect(distance(game.player, start)).toBeLessThan(1.2);
    expect(game.walkingOnGround).toBe(true);
    expect(game.relocations).toBe(relocations);
  });
}

function nearbyParts(scene: T.Scene) {
  const area = new T.Box3(new T.Vector3(x - 24, 4, z - 7), new T.Vector3(x + 24, 35, z + 32));
  const bounds = new T.Box3();
  const matrix = new T.Matrix4();
  const parts: T.Mesh[] = [];
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || !child.visible || child.userData.ground) return;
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

function sight(camera: T.PerspectiveCamera, target: T.Vector3, parts: T.Mesh[], margin = 0.05) {
  const projection = target.clone().project(camera);
  expect(Math.abs(projection.x)).toBeLessThan(0.97);
  expect(Math.abs(projection.y)).toBeLessThan(0.94);
  const ray = target.clone().sub(camera.position);
  const cast = new T.Raycaster(camera.position, ray.clone().normalize(), 0, ray.length() - margin);
  expect(cast.intersectObjects(parts, false)).toHaveLength(0);
}

test("the standard lens and arrival retain the existing south title and entrance in the same view", async () => {
  const { game, scene } = district(true);
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);
  const parts = nearbyParts(scene);
  const signs = [
    "economics-building-title",
    "economics-college-title",
    "economics-college-english",
  ].map((name) => scene.getObjectByName(name) as T.Mesh<T.PlaneGeometry>);
  const chow = scene.getObjectByName("economics-chow-title")!;
  expect(chow.position.distanceTo(signs[0]!.position)).toBeGreaterThan(45);
  const archival = scene.getObjectByName("economics-historical-title");
  expect(archival?.position.z).toBeLessThan(signs[1]!.position.z);

  const steps = stepProfile(4, (depth) => {
    const tread = at(0, 0, 5.29 + depth);
    return terrainHeight(tread.x, tread.z) - base;
  });
  const visibleRiser = at(3, steps.top - steps.rise - 0.077, 5.29 + steps.depth(1) + 0.014);
  const [ex, ey, ez, tx, ty, tz, fov] = economicsStandardView;
  for (const aspect of [1360 / 800, 412 / 870]) {
    const fit =
      aspect < 1.08
        ? Math.min(
            98,
            T.MathUtils.radToDeg(
              2 * Math.atan((Math.tan(T.MathUtils.degToRad(fov / 2)) * 1.08) / aspect),
            ),
          )
        : fov;
    const standard = new T.PerspectiveCamera(fit, aspect, 0.12, 800);
    standard.position.set(ex, ey, ez);
    standard.lookAt(tx, ty, tz);
    standard.updateMatrixWorld(true);
    for (const sign of signs) {
      const { width, height } = sign.geometry.parameters;
      for (const u of [-0.46, 0, 0.46])
        for (const v of [-0.36, 0.36])
          sight(
            standard,
            new T.Vector3(width * u, height * v, 0).applyMatrix4(sign.matrixWorld),
            parts,
          );
    }
    for (const u of [-5.41, 0, 5.41]) {
      sight(standard, at(u, 3.5, 5.01), parts);
      sight(standard, at(u, 4.82, 5.34), parts);
    }
    sight(standard, at(0, 20.92, 1.78), parts, 0.2);
    sight(standard, at(0, 3.22, 9.77), parts, 0.2);
    sight(standard, visibleRiser, parts, 0.13);
    sight(standard, at(0, 2.3, 2.62), parts);

    for (const firstPerson of [true, false]) {
      game.walkTo(start, yaw, economicsFront.pitch);
      game.firstPerson = firstPerson;
      const camera = new T.PerspectiveCamera(61, aspect, 0.12, 800);
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      for (const sign of signs.slice(0, 2)) {
        const { width, height } = sign.geometry.parameters;
        for (const u of [-0.46, 0.46])
          for (const v of [-0.36, 0.36])
            sight(
              camera,
              new T.Vector3(width * u, height * v, 0).applyMatrix4(sign.matrixWorld),
              parts,
            );
      }
      sight(camera, at(0, 2.3, 2.62), parts);
    }
  }
});
