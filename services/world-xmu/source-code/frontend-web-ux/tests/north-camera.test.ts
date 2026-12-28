import { expect, test } from "bun:test";
import * as T from "three";
import { type Occluder, firstHit, nearby } from "./camera-occlusion";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { northCameraSight } from "../src/pages/home/north-camera";
import { clippedRuns } from "../src/pages/home/perimeter-plan";
import { worldSections } from "../src/pages/home/scenery";

const dt = 1 / 60;
const aspects = [960 / 568, 390 / 844];
const porch = [
  { x: 828.59, z: -346.71, yaw: -26.49, view: -0.310854524, pitch: -0.14 },
  { x: 824.57, z: -347.89, yaw: -26.49, view: -0.040854524, pitch: -0.14 },
  { x: 824.7, z: -347.23, yaw: -26.49, view: -1.825854524, pitch: 0.01 },
  { x: 826.93, z: -347.79, yaw: -26.49, view: -0.2, pitch: -0.14 },
];
const gate = clippedRuns().find((run) => run.frontage?.finish === "drive")!;
const c = Math.cos(gate.yaw);
const s = Math.sin(gate.yaw);
const gateDistance = (x: number, z: number) => (x - gate.x) * s + (z - gate.z) * c;
const gatePoses = [
  { x: 1072.5, z: -139.81, yaw: -22.55, view: -13.203354524, pitch: -0.02 },
  { x: gate.x + 0.51 * s, z: gate.z + 0.51 * c, yaw: -0.64, view: -0.64, pitch: -0.02 },
  { x: gate.x + 1.7 * s, z: gate.z + 1.7 * c, yaw: -0.64, view: -0.64, pitch: -0.02 },
];

type Pose = (typeof porch)[number];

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

function restore(game: Game, pose: Pose) {
  game.restore({
    ...game.snapshot(),
    player: { x: pose.x, z: pose.z, yaw: pose.yaw },
    view: pose.view,
    pitch: pose.pitch,
    visited: [0, 1],
  });
  game.manualView = 100;
  expect(game.player.yaw).toBe(pose.yaw);
  expect([...game.visited]).toEqual([0, 1]);
}

function figure(game: Game, camera: T.PerspectiveCamera, meshes: Occluder[], label: string) {
  const { x, z } = game.player;
  if (game.closeCamera) throw new Error(`Eye-level view · ${label}`);
  for (const height of [1.32, 1.67]) {
    const target = new T.Vector3(x, game.height + height, z);
    const screen = target.clone().project(camera);
    if (screen.toArray().some((value) => Math.abs(value) >= 1))
      throw new Error(`Cropped figure ${screen.toArray()} · ${label}`);
    const segment = new T.Box3().expandByPoint(camera.position).expandByPoint(target);
    segment.expandByScalar(0.000001);
    const direction = target.sub(camera.position);
    const ray = new T.Raycaster(
      camera.position,
      direction.clone().normalize(),
      0,
      direction.length() - 0.021,
    );
    const hit = firstHit(ray, segment, meshes);
    if (hit)
      throw new Error(`Occluded figure at ${hit.point.toArray()} by ${hit.object.name} · ${label}`);
  }
}

function orbit(
  game: Game,
  pose: Pose,
  meshes: Occluder[],
  aspect: number,
  gateSide = 0,
  sense = 1,
) {
  restore(game, pose);
  const player = { ...game.player };
  const relocations = game.relocations;
  if (pose === porch[1]) {
    // This archived point intersects the lobby margin. Only normal restore
    // may move the character to the legal adjacent spot.
    expect(game.solid(pose.x, pose.z, 0.34)).toBe(true);
    expect(Math.hypot(player.x - pose.x, player.z - pose.z)).toBeLessThan(0.6);
    expect(game.clearFootstep(player.x, player.z)).toBe(true);
  } else {
    expect(player.x).toBe(pose.x);
    expect(player.z).toBe(pose.z);
  }
  const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
  const chase = chaseState({ matches: false });
  const last = new T.Vector3();
  for (let degree = 0; degree <= 360; degree++) {
    const view = pose.view + (sense * degree * Math.PI) / 180;
    game.view = view;
    follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    const eye = camera.position;
    const label = JSON.stringify({
      pose,
      degree,
      aspect,
      sense,
      eye,
      reach: chase.narrowEye?.reach,
    });
    figure(game, camera, meshes, label);
    if (gateSide && gateSide * gateDistance(eye.x, eye.z) < 0.1)
      throw new Error(`Camera crossed the closed barrier · ${label}`);
    if (degree && eye.distanceTo(last) > 0.42)
      throw new Error(`Camera jumped ${eye.distanceTo(last)} metres · ${label}`);
    last.copy(eye);
    expect(game.view).toBe(view);
    expect(game.pitch).toBe(pose.pitch);
  }
  expect(game.player).toEqual(player);
  expect(game.relocations).toBe(relocations);
}

test("386 sight plane follows the closed model gate and leaves other streets unaffected", () => {
  const bounds = northCameraSight(gate.x, gate.z)!;
  expect(bounds).toHaveLength(1);
  expect(bounds[0]!.x).toBeCloseTo(gate.x, 9);
  expect(bounds[0]!.z).toBeCloseTo(gate.z, 9);
  expect(bounds[0]!.c).toBeCloseTo(c, 9);
  expect(bounds[0]!.s).toBeCloseTo(s, 9);
  expect(bounds[0]!.halfWidth).toBeCloseTo(gate.length / 2 + 0.04, 9);
  expect(northCameraSight(1067.86, -150.79)).toBeUndefined();
  expect(northCameraSight(902, -249.5)).toBeUndefined();
});

for (const high of [false, true]) {
  const quality = high ? "high" : "low";
  test(`${quality} · P425 lobby and 386 gate keep the figure visible through an orbit`, async () => {
    const { game, scene } = district(high);
    const roots = [scene, await model];
    const porchMeshes = nearby(
      roots,
      new T.Box3(new T.Vector3(817, 24, -356), new T.Vector3(839, 34, -337)),
    );
    const gateMeshes = nearby(
      roots,
      new T.Box3(new T.Vector3(1064, 14, -150), new T.Vector3(1082, 23, -132)),
    );
    expect(porchMeshes.length).toBeGreaterThan(24);
    expect(gateMeshes.length).toBeGreaterThan(24);
    expect(game.clearFootstep(gate.x, gate.z)).toBe(false);
    for (const aspect of aspects) {
      for (const pose of porch) orbit(game, pose, porchMeshes, aspect);
      for (const [index, pose] of gatePoses.entries()) {
        const gateSide = index === 0 ? -1 : 1;
        expect(gateSide * gateDistance(pose.x, pose.z)).toBeGreaterThan(0.2);
        orbit(game, pose, gateMeshes, aspect, gateSide);
        orbit(game, pose, gateMeshes, aspect, gateSide, -1);
      }
    }
  }, 90000);
}
