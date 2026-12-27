import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { around, byKey, siteById } from "../../backend-service/social-sites";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { distanceToSegment, map } from "../src/pages/home/geography";
import { keliApproach, keliKey, keliWalk } from "../src/pages/home/keli-approach";
import { surfaceRoads } from "../src/pages/home/paving";
import { bayWidth, frontagePlan, porchLevel } from "../src/pages/home/porch-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, waitingPoint } from "../src/pages/home/transit-platform";
import { WalkingGuide } from "../src/pages/home/walking-route";

const host = keliWalk(keliKey)!;
const shops = ["p394528", "p394529"];
const front = { x: -623.3, z: -459.15 };
const rear = { x: -636.95, z: -492.41 };
const fence = { x: -634.69, z: -498.08 };
const dorm = { x: -580.75, z: -449.91 };
const signSide = { x: -605.86, z: -458.46 };
const stop = transitNetwork().stops.get("keli")!;
const [, roadWidth, , road] = surfaceRoads.find(([id]) => id === 167145465)!;
const roadClearance = ({ x, z }: Point) =>
  Math.min(...road.slice(1).map((p, i) => distanceToSegment(x, z, road[i]!, p))) - roadWidth / 2;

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
  const game = new Game();
  const scene = new T.Scene();
  try {
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Register the normal street, porch and planting collisions.
    }
    game.obstacles.push(...furniture(stop));
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

function approach(game: Game, start: Point) {
  expect(game.walkTo(start, Math.atan2(host.x - start.x, start.z - host.z))).toBe(true);
  expect(distance(game.player, start)).toBeLessThan(0.001);
  const guide = new WalkingGuide(game, host, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const relocations = game.relocations;
  const dt = 1 / 60;
  let grounded = true;
  for (let i = 0; i < 60 / dt && guide.following && distance(game.player, host) >= 0.4; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    grounded &&= game.walkingOnGround;
  }
  expect(guide.following).toBe(true);
  expect(distance(game.player, host)).toBeLessThan(0.4);
  game.faceArrival(host.entrance, 0, host.pitch);
  for (let i = 0; i < 120; i++) game.tick(dt, 0, 0, false, false);
  expect(grounded && game.walkingOnGround).toBe(true);
  expect(game.relocations).toBe(relocations);
  expect(roadClearance(game.player)).toBeGreaterThan(0);
  expect(keliApproach(game.player.x, game.player.z)).toBe(keliKey);
  const yaw = Math.atan2(host.entrance.x - game.player.x, game.player.z - host.entrance.z);
  expect(Math.cos(game.view - yaw)).toBeCloseTo(1, 3);
}

for (const high of [false, true])
  test(`the modeled 克立楼 walk ends at its porch from the adjacent routes, high=${high}`, () => {
    const { game } = district(high);
    expect(roadClearance(host)).toBeGreaterThan(0.4);
    expect(game.solid(host.x, host.z, 0.55)).toBe(false);
    expect(game.solid(host.entrance.x, host.entrance.z, 0.35)).toBe(true);
    for (const start of [dorm, waitingPoint(stop).point, signSide, front, rear, fence])
      approach(game, start);
  });

function nearbyParts(scene: T.Scene, center: T.Vector3) {
  const nearby = new T.Box3().setFromCenterAndSize(center, new T.Vector3(24, 12, 24));
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  const parts: T.Mesh[] = [];
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || !child.visible) return;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    const box = child.geometry.boundingBox!;
    if (!(child instanceof T.InstancedMesh)) {
      if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(nearby)) parts.push(child);
      return;
    }
    for (let i = 0; i < child.count; i++) {
      child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
      if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(nearby)) continue;
      const mesh = new T.Mesh(child.geometry, child.material);
      mesh.matrixWorld.copy(matrix);
      parts.push(mesh);
    }
  });
  return parts;
}

test("the arrival frames the two existing door panels through the street scenery", async () => {
  const { game, scene } = district(true);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);

  const id = 560033661;
  const outline = map.buildings.find(([key]) => key === id)![2];
  const facade = frontagePlan(outline, bayWidth(id), id)[2]!;
  const glass = new T.Vector3(host.entrance.x, porchLevel(facade) + 1.56, host.entrance.z);
  const parts = nearbyParts(scene, glass);
  const axis = new T.Vector3(Math.cos(facade.yaw), 0, -Math.sin(facade.yaw));
  expect(game.walkTo(host, host.yaw, host.pitch)).toBe(true);
  for (const firstPerson of [true, false]) {
    game.firstPerson = firstPerson;
    const camera = new T.PerspectiveCamera(61, 412 / 870, 0.12, 800);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 90; i++) follow(game, camera, chase, 1 / 60);
    camera.updateMatrixWorld();
    for (const side of [-0.655, 0.655]) {
      const panel = glass.clone().addScaledVector(axis, side);
      const screen = panel.clone().project(camera);
      expect(Math.abs(screen.x)).toBeLessThan(0.99);
      expect(Math.abs(screen.y)).toBeLessThan(0.7);
      const ray = panel.clone().sub(camera.position);
      const sight = new T.Raycaster(
        camera.position,
        ray.clone().normalize(),
        0,
        ray.length() + 0.04,
      );
      const [surface] = sight.intersectObjects(parts, false);
      expect(surface?.point.distanceTo(panel)).toBeLessThan(0.04);
    }
  }
});

test("the local exterior identifies 克立楼 and keeps the original building stamp", () => {
  expect(keliApproach(host.x, host.z)).toBe(keliKey);
  for (const p of [dorm, signSide, rear, fence, { x: -634.2, z: -499.3 }]) {
    expect(keliApproach(p.x, p.z)).toBeUndefined();
  }
  expect(siteById(keliKey)?.name).toBe("克立楼");
  const nearby = around({ ...host, y: terrainHeight(host.x, host.z) });
  expect(nearby.some(({ site }) => site.key === keliKey)).toBe(true);
  for (const key of shops) {
    expect(keliWalk(key)).toBeUndefined();
    expect(byKey.has(key)).toBe(false);
  }
});
