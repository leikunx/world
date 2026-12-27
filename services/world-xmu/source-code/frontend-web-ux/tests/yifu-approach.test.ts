import { expect, test } from "bun:test";
import * as T from "three";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { edgeDistance, furong, waterHeight } from "../src/pages/home/geography";
import { frameAt } from "../src/pages/home/lot-kit";
import { worldSections } from "../src/pages/home/scenery";
import { prepareSign } from "../src/pages/home/signs";
import { WalkingGuide } from "../src/pages/home/walking-route";
import { yifuApproach, yifuFront, yifuWalk } from "../src/pages/home/yifu-approach";

const keli = { x: -636.71, z: -504.18 };
const lake = { x: -635.2, z: -317.6 };
const { key, name, x, z, yaw } = yifuFront;
const { walk, look, pitch } = yifuWalk(key)!;
const at = frameAt(x, z, yaw);
const point = ([x, z]: [number, number]) => ({ x, z });
const stop: WalkTarget = { ...point(walk), entrance: point(look), pitch, key, name };
const dt = 1 / 60;

function district(high: boolean) {
  const text: string[] = [];
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
      fillText: (value: string) => text.push(value),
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
  let sign: T.Mesh<T.PlaneGeometry> | undefined;
  try {
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Load the same district and collisions as the walkthrough.
    }
    scene.updateMatrixWorld(true);
    scene.traverse((child) => {
      if (!(child instanceof T.Mesh) || !(child.geometry instanceof T.PlaneGeometry)) return;
      const { width, height } = child.geometry.parameters;
      if (width === 4.16 && height === 1.07 && distance(child.position, stop.entrance!) < 0.02)
        sign = child;
    });
    const camera = new T.PerspectiveCamera(61, 1.7);
    camera.position.set(stop.x, sign!.position.y, stop.z);
    camera.lookAt(sign!.position);
    camera.updateMatrixWorld();
    prepareSign(sign!, camera, 760);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  expect(text).toContain("逸 夫 楼");
  return { scene, game, sign: sign! };
}

function nearbyParts(scene: T.Scene, sign: T.Mesh) {
  const near = new T.Box3().setFromCenterAndSize(sign.position, new T.Vector3(29, 18, 29));
  const matrix = new T.Matrix4();
  const bounds = new T.Box3();
  const parts: T.Mesh[] = [];
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || !child.visible || child === sign) return;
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

function followTo(game: Game, start: Point) {
  expect(game.teleport(start)).toBe(true);
  expect(game.player).toMatchObject(start);
  const guide = new WalkingGuide(game, stop, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const relocations = game.relocations;
  for (let i = 0; i < 90 / dt && guide.following && distance(game.player, stop) >= 0.4; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    expect(game.walkingOnGround && !game.falling).toBe(true);
  }
  expect(distance(game.player, stop)).toBeLessThan(0.4);
  game.faceArrival(stop.entrance!, 0, pitch);
  for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
  expect(game.relocations).toBe(relocations);
  expect(distance(game.player, stop)).toBeLessThan(0.55);
  expect(yifuApproach(game.player.x, game.player.z)).toBe(key);
}

function checkCamera(game: Game, sign: T.Mesh, parts: T.Mesh[]) {
  const signCorners = [-1, 1].flatMap((u) =>
    [-1, 1].map((v) => sign.localToWorld(new T.Vector3(u * 2.08, v * 0.535, 0))),
  );
  const glazing = [-2.55, 2.55].map((u) => {
    const [x, z] = at(u, 0.337);
    return new T.Vector3(x, sign.position.y - 4.62 + 1.2, z);
  });
  for (const aspect of [16 / 9, 9 / 16]) {
    for (const firstPerson of [true, false]) {
      game.firstPerson = firstPerson;
      const camera = new T.PerspectiveCamera(61, aspect, 0.12, 2400);
      const chase = chaseState({ matches: true });
      for (let i = 0; i < 30; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      for (const target of [...signCorners, ...glazing]) {
        const screen = target.clone().project(camera);
        const limit = 0.97;
        if (Math.abs(screen.x) >= limit || Math.abs(screen.y) >= limit || Math.abs(screen.z) >= 1)
          throw Error(
            JSON.stringify({ aspect, firstPerson, target, screen, camera: camera.position }),
          );
        const ray = target.clone().sub(camera.position);
        const length = ray.length();
        const sight = new T.Raycaster(camera.position, ray.normalize(), 0, length - 0.035);
        const hits = sight.intersectObjects(parts, false);
        if (hits.length)
          throw Error(JSON.stringify({ aspect, firstPerson, target, hit: hits[0]!.point }));
        if (glazing.includes(target)) {
          sight.near = length - 0.035;
          sight.far = length + 0.058;
          expect(sight.intersectObjects(parts, false).length).toBeGreaterThan(0);
        }
      }
    }
  }
}

test("only the exterior apron identifies the Yifu lobby", () => {
  expect(yifuApproach(stop.x, stop.z)).toBe(key);
  expect(yifuApproach(...at(2.55, 1))).toBe(key);
  expect(yifuApproach(-619.72, -407.44)).toBeUndefined();
  expect(yifuApproach(...at(0, -0.01))).toBeUndefined();
  expect(yifuApproach(...at(0, -3))).toBeUndefined();
  expect(yifuApproach(...at(0, -12))).toBeUndefined();
  expect(yifuApproach(...at(0, 16))).toBeUndefined();
  expect(yifuApproach(...at(6, 8))).toBeUndefined();
  expect(yifuWalk("p389974")).toBeUndefined();
  expect(yifuWalk("p422817")).toBeUndefined();
  expect(waterHeight(lake.x, lake.z)).toBeUndefined();
  expect(edgeDistance(furong, lake.x, lake.z)).toBeLessThan(2);
});

for (const high of [false, true])
  test(`${high ? "high" : "low"} · both walks frame the Yifu lettering and closed glass doors`, () => {
    const { game, scene, sign } = district(high);
    const parts = nearbyParts(scene, sign);
    expect(game.solid(stop.x, stop.z, 0.8)).toBe(false);
    for (const start of [keli, lake]) {
      followTo(game, start);
      checkCamera(game, sign, parts);
    }

    for (const u of [-1.73, 1.73]) {
      expect(game.teleport(point(at(u, 8)), -yaw)).toBe(true);
      for (let i = 0; i < 4 / dt; i++) game.tick(dt, 0, 1, false, false);
      expect(yifuApproach(game.player.x, game.player.z)).toBe(key);
      const gap = distance(game.player, point(at(u, 0)));
      expect(gap).toBeGreaterThan(0.28);
      expect(gap).toBeLessThan(0.45);
      expect(game.walkingOnGround).toBe(true);
    }
  });
