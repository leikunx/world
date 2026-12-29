import { beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunLife } from "../src/pages/home/haiyun-life";

// Keep the original 099 floor plan in its own axes. Local +x parallels way 479151598.
const room = { x: 1271, z: -456 };
const along = new T.Vector3(-146.6, 0, 86.3).normalize();
const out = new T.Vector3(-along.z, 0, along.x);
const axes = new T.Matrix4().makeBasis(along, new T.Vector3(0, 1, 0), out);
const origin = new T.Vector3(room.x, 0, room.z);
const game = new Game();
let base: number;
let inside: T.Object3D;

beforeAll(() => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const context = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => context }) },
  });
  try {
    const scene = new T.Scene();
    haiyunLife(new Campus(scene, game));
    scene.updateMatrixWorld();
    const hall = scene.children.find(
      (item): item is T.LOD =>
        item instanceof T.LOD && item.position.x === room.x && item.position.z === room.z,
    );
    expect(hall).toBeDefined();
    base = hall!.position.y;
    inside = hall!.levels[0]!.object;
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

type Point = [number, number, number];

function rayAt([x, y, z]: Point, direction: Point, far: number) {
  const ray = new T.Raycaster(
    new T.Vector3(x, base + y, z).applyMatrix4(axes).add(origin),
    new T.Vector3(...direction).transformDirection(axes),
    0,
    far,
  );
  return ray.intersectObject(inside, true)[0];
}

function solid(x: number, z: number) {
  const p = new T.Vector3(x, 0, z).applyMatrix4(axes).add(origin);
  return game.solid(p.x, p.z, 0.34);
}

test("the window-side return has steel bars, unobstructed slat gaps and an open top", () => {
  expect(rayAt([14.1, 1.11, -2.5 - 1.3], [-1, 0, 0], 0.75)).toBeUndefined();
  const bar = rayAt([14.1, 1.11, -2.5 - 1.336], [-1, 0, 0], 0.75);
  expect(bar?.point.clone().sub(origin).dot(along)).toBeCloseTo(13.634, 3);
  expect(rayAt([8.1, 3.58, -2.3], [0, 0, -1], 4.4)).toBeUndefined();
  expect(rayAt([8.1, 3.37, -2.3], [0, 0, -1], 0.5)).toBeDefined();
});

test("both arches stay open between genuinely folded orange drapes", () => {
  for (const center of [5.19, 10.81]) {
    expect(rayAt([center, 1.1, -2.25], [0, 0, -1], 0.78)).toBeUndefined();
    const foldDepths = [];
    const drapes = new Set<number>();
    for (const x of [0.49, 0.53, 0.57, 0.61, 0.65, 0.69, 0.73]) {
      const hit = rayAt([center + x, 1.1, -2.25], [0, 0, -1], 0.78);
      expect(hit?.instanceId).toBeDefined();
      drapes.add(hit!.instanceId!);
      foldDepths.push(hit!.distance);
    }
    expect(drapes.size).toBe(1);
    expect(Math.max(...foldDepths) - Math.min(...foldDepths)).toBeGreaterThan(0.07);
  }
});

test("players can still take the window-side approach and the main aisle around the screen", () => {
  for (let z = -1.3; z < 2.78; z += 0.12) {
    expect(solid(16, z), `window side z=${z}`).toBe(false);
  }
  for (let x = 0; x <= 16; x += 0.15) {
    expect(solid(x, -1.1), `main aisle x=${x}`).toBe(false);
  }
  for (const x of [5.19, 10.81]) {
    expect(solid(x, -2.53)).toBe(false);
    expect(solid(x, -4.5)).toBe(true);
  }
  expect(solid(13.61, -3.8)).toBe(true);
});
