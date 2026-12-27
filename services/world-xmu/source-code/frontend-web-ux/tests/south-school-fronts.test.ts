import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { southSchoolVisit } from "../src/pages/home/south-school-fronts";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const point = ([x, z]: [number, number]) => ({ x, z });
const sites = [
  { key: "b382434", from: { x: -594.25, z: 49.28 }, step: 1.37, inside: -1.63 },
  { key: "b382432", from: "b382434", step: 0.95, inside: -3.55 },
  { key: "b382440", from: { x: -490.54, z: 47.05 }, step: 1.37, inside: -1.63 },
  { key: "b382438", from: "b382440", step: -2.1, inside: -5.9 },
];

function district(high: boolean) {
  const scene = new Scene();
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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Load the ordinary outdoor collision and walk surfaces.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { scene, game };
}

function followRoute(game: Game, stop: Point, entrance: Point, pitch: number) {
  const guide = new WalkingGuide(game, { ...stop, entrance, pitch }, true);
  const relocations = game.relocations;
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 3600 && guide.following && distance(game.player, stop) >= 0.4; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      if (i % 5 === 0) guide.update();
    }
    expect(distance(game.player, stop)).toBeLessThan(0.4);
    expect(game.footSupport?.floor ?? 0).toBe(0);
    expect(game.relocations).toBe(relocations);
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`southern campus exterior arrivals lead to their steps at ${high ? "high" : "low"} quality`, () => {
    const { game } = district(high);
    for (const { key, from, step, inside } of sites) {
      const visit = southSchoolVisit(key)!;
      const stop = point(visit.walk);
      const look = point(visit.look);
      const span = distance(stop, look);
      const at = (offset: number) => ({
        x: look.x + (offset * (stop.x - look.x)) / span,
        z: look.z + (offset * (stop.z - look.z)) / span,
      });
      expect(visit.access.hint).toContain("游戏内仅开放");
      expect(game.solid(stop.x, stop.z, 0.72), key).toBe(false);
      expect(game.walks?.sample(at(step).x, at(step).z)?.floor, key).toBe(0);
      expect(walkClear(game, stop, at(step)), key).toBe(true);
      expect(walkClear(game, at(step), at(inside)), key).toBe(false);
      const origin = typeof from === "string" ? point(southSchoolVisit(from)!.walk) : from;
      expect(game.walkTo(origin, 0), key).toBe(true);
      followRoute(game, stop, look, visit.pitch);
    }
  });
}

test("southern campus stops frame the existing plaque, canopy and two model doors", async () => {
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  for (const high of [false, true]) {
    const { scene, game } = district(high);
    scene.add(model);
    scene.updateMatrixWorld(true);
    for (const { key } of sites) {
      const { walk, look, pitch } = southSchoolVisit(key)!;
      const stop = point(walk);
      const target = point(look);
      const yaw = Math.atan2(target.x - stop.x, stop.z - target.z);
      for (const aspect of [1124 / 662, 360 / 900]) {
        for (const firstPerson of [true, false]) {
          const hint = `${key} / ${high} / ${aspect} / ${firstPerson}`;
          expect(game.walkTo(stop, yaw, pitch), hint).toBe(true);
          game.firstPerson = firstPerson;
          const eye = game.walkCameraHeight() + 1.62;
          const y = eye - Math.tan(pitch) * distance(stop, target);
          const mark = new Vector3(target.x, y, target.z);
          const camera = new PerspectiveCamera(55, aspect, 0.12, 800);
          const chase = chaseState({ matches: false });
          for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
          camera.updateMatrixWorld(true);
          const projected = mark.clone().project(camera);
          expect(Math.max(Math.abs(projected.x), Math.abs(projected.y)), hint).toBeLessThan(0.85);
          const ray = mark.clone().sub(camera.position);
          const cast = new Raycaster(
            camera.position,
            ray.clone().normalize(),
            0.12,
            ray.length() + 0.25,
          );
          const hit = cast.intersectObjects(scene.children, true)[0];
          expect(hit?.point.distanceTo(mark) ?? Infinity, hint).toBeLessThan(0.25);
        }
      }
    }
  }
});
