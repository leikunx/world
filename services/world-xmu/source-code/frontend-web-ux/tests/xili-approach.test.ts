import { expect, test } from "bun:test";
import { CanvasTexture, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { distance, Game } from "../src/pages/home/game";
import { crossesRoad } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";
import {
  xiliEstateExit,
  xiliGate,
  xiliGatePoint,
  xiliGateStatusAt,
} from "../src/pages/home/xili-approach";
import { xiliApproachPaving } from "../src/pages/home/xili-approach-paving";

type Local = [u: number, v: number];
function point(u: number, v: number) {
  const [x, z] = xiliGatePoint(u, v);
  return { x, z };
}

let district: Game;
function world() {
  if (district) return district;
  const game = new Game();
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
    for (const _ of worldSections(new Scene(), game, false, new CanvasTexture(canvas))) {
      // Load the actual gate, estate footprints, stairs and street.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return (district = game);
}

test("386 keeps each approach on its own side of the closed barrier", () => {
  const game = world();
  const street = xiliGate.outside;
  expect(crossesRoad(street.x, street.z, -1, 0.34)).toBeFalse();
  expect(walkClear(game, point(28, 2.05), street)).toBeTrue();
  expect(walkClear(game, point(-12, 3.15), street)).toBeTrue();
  expect(xiliGateStatusAt(1103.46, -156.38)).toBeUndefined();
  for (const exterior of [true, false]) {
    const yaw = (exterior ? 0 : Math.PI) - xiliGate.yaw;
    expect(game.teleport(exterior ? street : xiliGate.inside, yaw)).toBeTrue();
    const relocations = game.relocations;
    for (let i = 0; i < 250; i++) game.tick(1 / 60, 0, 1, false, false);
    const at = game.player;
    const along =
      (at.x - xiliGate.x) * Math.sin(xiliGate.yaw) + (at.z - xiliGate.z) * Math.cos(xiliGate.yaw);
    expect(along * (exterior ? 1 : -1)).toBeCloseTo(0.5, 1);
    const hint = xiliGateStatusAt(at.x, at.z);
    expect(hint?.side).toBe(exterior ? "street" : "inside");
    expect(hint?.hint).toContain("游戏内车栏关闭");
    expect(hint?.hint).toContain("现实开放待核");
    expect(hint?.hint).toContain(exterior ? "西里人行道" : "北二路出入口");
    expect(game.relocations).toBe(relocations);
  }
});

test("386 paving follows the grade from the apron through to the estate road", () => {
  const game = world();
  const scene = new Scene();
  const obstacles = game.obstacles.length;
  xiliApproachPaving(new Campus(scene, game, true));
  expect(game.obstacles).toHaveLength(obstacles);
  expect(scene.userData.pavedAreas).toHaveLength(1);
  scene.updateMatrixWorld(true);
  const centers: Local[] = [
    [0, -1],
    [0, -8],
    [0.5, -12],
    [2.2, -20],
    [3.65, -29.5],
    [4.1, -44.95],
  ];
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const [u, v] of centers) {
    for (const margin of [-1, 0, 1]) {
      const { x, z } = point(u + margin, v);
      const ground = terrainHeight(x, z);
      ray.ray.origin.set(x, ground + 1, z);
      const [surface] = ray.intersectObjects(scene.children);
      expect(surface?.point.y).toBeCloseTo(ground + 0.039, 3);
      expect(game.solid(x, z, 0.72)).toBeFalse();
    }
  }
  const { x, z } = xiliGate.outside;
  ray.ray.origin.set(x, terrainHeight(x, z) + 1, z);
  expect(ray.intersectObjects(scene.children)).toHaveLength(0);
});

test("the north-road exit named in the courtyard hint is reachable by existing walking guidance", () => {
  const game = world();
  const start = xiliGate.inside;
  const yaw = Math.atan2(xiliEstateExit.x - start.x, start.z - xiliEstateExit.z);
  expect(game.teleport(start, yaw)).toBeTrue();
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, xiliEstateExit, true);
  for (let i = 0; i < 1600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const opening = { x: 972.90161, z: -270.42621 };
  let nearest = Infinity;
  for (let i = 0; i < 8000 && guide.following && distance(game.player, xiliEstateExit) > 0.4; i++) {
    const input = guide.steer(0, 1, 1 / 60, true);
    game.tick(1 / 60, input?.x ?? 0, input?.y ?? 1, false, false);
    nearest = Math.min(nearest, distance(game.player, opening));
    if (i % 3 === 0) guide.update();
  }
  guide.dispose();
  expect(nearest).toBeLessThan(2);
  expect(distance(game.player, xiliEstateExit)).toBeLessThan(0.4);
  expect(game.relocations).toBe(relocations);
});
