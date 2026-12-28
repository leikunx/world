import { expect, test } from "bun:test";
import { Box3, CanvasTexture, InstancedMesh, Mesh, Raycaster, Scene, Vector3 } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";

const dt = 1 / 60;
const roadZ = 305.59;
const doorZ = 283.98;
const landingZ = 284.69;
const doors = [763.76, 758, 752.24];
type Contact = Point & { y: number };

function district(high: boolean) {
  const game = new Game();
  const scene = new Scene();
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
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Load the same render batches and walking surfaces as the world.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  const region = new Box3(new Vector3(751, 22, 284), new Vector3(765, 31, roadZ));
  const bounds = new Box3();
  const meshes: Mesh[] = [];
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (object instanceof InstancedMesh) {
      if (!object.boundingBox) object.computeBoundingBox();
      bounds.copy(object.boundingBox!);
    } else {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      bounds.copy(object.geometry.boundingBox!);
    }
    if (bounds.applyMatrix4(object.matrixWorld).intersectsBox(region)) meshes.push(object);
  });
  return { game, meshes };
}

function press(game: Game, lateral: number, forward: number, sprint: boolean, label: string) {
  const before = { ...game.player };
  const height = game.height;
  const relocations = game.relocations;
  game.tick(dt, lateral, forward, sprint, false);
  expect(game.relocations, label).toBe(relocations);
  expect(game.walkingOnGround && !game.underground && !game.onOverpass, label).toBe(true);
  expect(game.footSupport?.floor ?? 0, label).toBe(0);
  expect(distance(before, game.player), label).toBeLessThan(0.18);
  expect(Math.abs(game.height - height), label).toBeLessThanOrEqual(0.245 + 1e-6);
}

function travel(game: Game, to: Point, sprint: boolean, label: string) {
  const from = { ...game.player };
  const contacts: Contact[] = [];
  let stairSpeed = 0;
  let stayedOnStairs = true;
  for (let i = 0; i < 600; i++) {
    const { x, z } = game.player;
    const left = distance({ x, z }, to);
    if (left <= 0.12) break;
    press(game, (to.x - x) / left, (z - to.z) / left, sprint, label);
    const support = game.footSupport;
    stayedOnStairs &&= Boolean(support?.deck.count);
    if (!support) continue;
    if (support.deck.count) stairSpeed = Math.max(stairSpeed, game.speed);
    const last = contacts.at(-1);
    if (!last || Math.abs(last.y - support.y) > 0.04 || distance(last, game.player) > 0.6) {
      contacts.push({ x: game.player.x, z: game.player.z, y: support.y });
    }
  }
  expect(distance(game.player, to), label).toBeLessThanOrEqual(0.12);
  expect(traceSteps(game, from, to, true), label).not.toBeNull();
  return { contacts, stairSpeed, stayedOnStairs };
}

function onRenderedSurface(meshes: Mesh[], contacts: Contact[], label: string) {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1);
  for (const { x, y, z } of contacts) {
    ray.ray.origin.set(x, y + 0.55, z);
    const hit = ray.intersectObjects(meshes, false)[0];
    const at = `${label} (${x.toFixed(2)}, ${z.toFixed(2)})`;
    expect(hit, at).toBeDefined();
    expect(Math.abs(hit!.point.y - y), at).toBeLessThan(0.065);
  }
}

function closedDoor(game: Game, x: number, sprint: boolean, label: string) {
  expect(game.footSupport?.deck.count, label).toBe(0);
  const landing = game.height;
  for (let i = 0; i < 50; i++) press(game, 0, 1, sprint, label);
  expect(game.player.x, label).toBeCloseTo(x, 1);
  expect(game.player.z, label).toBeGreaterThan(doorZ + 0.1);
  expect(game.player.z, label).toBeLessThan(doorZ + 0.6);
  expect(game.speed, label).toBeCloseTo(0, 3);
  expect(game.height, label).toBeCloseTo(landing, 3);
}

function start(game: Game, at: Point) {
  expect(game.walkTo(at, 0)).toBe(true);
  expect(distance(game.player, at)).toBeLessThan(0.001);
}

for (const high of [false, true]) {
  test(`sports hall south stairs reach all three closed doors in both directions · high=${high}`, () => {
    const { game, meshes } = district(high);
    for (const x of doors) {
      const road = { x, z: roadZ };
      const landing = { x, z: landingZ };
      const walkSpeeds: number[] = [];
      for (const sprint of [false, true]) {
        const label = `${sprint ? "sprint" : "walk"} at x=${x}`;
        start(game, road);
        const roadHeight = game.height;
        const up = travel(game, landing, sprint, `${label} ascending`);
        expect(game.height, label).toBeGreaterThan(roadHeight);
        closedDoor(game, x, sprint, label);
        const down = travel(game, road, sprint, `${label} descending`);
        expect(game.height, label).toBeCloseTo(roadHeight, 1);
        expect(up.stairSpeed, label).toBeGreaterThan(0);
        expect(down.stairSpeed, label).toBeGreaterThan(0);
        if (!sprint) walkSpeeds.push(up.stairSpeed, down.stairSpeed);
        else {
          expect(up.stairSpeed, label).toBeGreaterThan(walkSpeeds[0]!);
          expect(down.stairSpeed, label).toBeGreaterThan(walkSpeeds[1]!);
        }
        onRenderedSurface(meshes, [...up.contacts, ...down.contacts], label);
      }
    }

    for (const sprint of [false, true]) {
      const label = sprint ? "sprint turn" : "walk turn";
      const midpoint = { x: 758, z: 289.74 };
      start(game, { x: 759.08, z: roadZ });
      const up = travel(game, midpoint, sprint, label);
      expect(game.footSupport?.deck.count ?? 0, label).toBeGreaterThan(0);
      const turned = travel(game, { ...midpoint, x: 761.8 }, sprint, label);
      expect(turned.stayedOnStairs, label).toBe(true);
      expect(Math.sin(game.player.yaw), label).toBeGreaterThan(0.95);
      const rightDoor = travel(game, { x: doors[0]!, z: landingZ }, sprint, label);
      closedDoor(game, doors[0]!, sprint, label);
      const diagonal = travel(game, { x: doors[2]!, z: roadZ }, sprint, label);
      expect(diagonal.stairSpeed, label).toBeGreaterThan(0);
      onRenderedSurface(
        meshes,
        [...up.contacts, ...turned.contacts, ...rightDoor.contacts, ...diagonal.contacts],
        label,
      );
    }
  }, 20_000);
}
