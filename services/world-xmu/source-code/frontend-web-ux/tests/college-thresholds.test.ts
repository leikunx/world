import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { collegeThreshold, collegeThresholdVisit } from "../src/pages/home/college-thresholds";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { frameAt } from "../src/pages/home/lot-kit";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const point = ([x, z]: [number, number]) => ({ x, z });
const sites = [
  {
    key: "b382442",
    from: { x: -401.1, z: 73.5 },
    frame: collegeFrames.news,
    indoors: [1.09, 0.4],
    plaque: [4.095, 3.72],
  },
  {
    key: "b382444",
    from: { x: -367.87, z: 74.1 },
    frame: collegeFrames.dezhen,
    indoors: [0, 2],
    plaque: [4.34, 4.14],
  },
] as const;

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
      // Load the actual approach surfaces and nearby building collisions.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { scene, game };
}

function guideTo(game: Game, stop: Point, entrance: Point, pitch: number) {
  const guide = new WalkingGuide(game, { ...stop, entrance, pitch }, true);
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
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`modeled school door approaches support the final steps at ${high ? "high" : "low"} quality`, () => {
    const { game } = district(high);
    for (const { key, from, frame, indoors } of sites) {
      const visit = collegeThresholdVisit(key)!;
      const stop = point(visit.walk);
      const door = point(visit.look);
      const threshold = collegeThreshold(key)!;
      const inside = point(frameAt(frame[0], frame[1], frame[2])(indoors[0], indoors[1]));
      expect(visit.access.hint).toContain("实景门位待核，游戏内仅开放外观");
      expect(walkClear(game, stop, threshold), key).toBe(true);
      expect(game.walks?.sample(threshold.x, threshold.z)?.floor, key).toBe(0);
      expect(walkClear(game, threshold, inside), key).toBe(false);

      expect(game.walkTo(from, 0), key).toBe(true);
      const relocations = game.relocations;
      guideTo(game, stop, door, visit.pitch);
      game.faceArrival(door, 0, visit.pitch);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      const yaw = Math.atan2(door.x - game.player.x, game.player.z - door.z);
      expect(Math.cos(game.view - yaw), key).toBeCloseTo(1, 3);

      let nearest = Infinity;
      for (let i = 0; i < 240; i++) {
        game.tick(dt, 0, 1, false, false);
        nearest = Math.min(nearest, distance(game.player, threshold));
      }
      expect(nearest, key).toBeLessThan(0.2);
      expect(game.footSupport?.floor, key).toBe(0);
      const outside =
        (game.player.x - inside.x) * Math.sin(yaw) - (game.player.z - inside.z) * Math.cos(yaw);
      expect(outside, key).toBeLessThan(-0.4);
      for (let i = 0; i < 240 && distance(game.player, stop) >= 0.5; i++)
        game.tick(dt, 0, -1, false, false);
      expect(distance(game.player, stop), key).toBeLessThan(0.5);
      expect(game.relocations, key).toBe(relocations);
    }
  });
}

test("school arrival cameras frame the intended doors and signs in both views", async () => {
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  for (const high of [false, true]) {
    const { scene, game } = district(high);
    scene.add(model);
    scene.updateMatrixWorld(true);
    for (const { key, frame, plaque } of sites) {
      const { walk, look, pitch } = collegeThresholdVisit(key)!;
      const stand = point(walk);
      const at = point(look);
      const yaw = Math.atan2(at.x - stand.x, stand.z - at.z);
      const [plaqueX, plaqueZ] = frameAt(frame[0], frame[1], frame[2])(0, plaque[0]);
      const sign = new Vector3(plaqueX, terrainHeight(frame[0], frame[1]) + plaque[1], plaqueZ);
      for (const aspect of [1124 / 662, 360 / 900]) {
        for (const firstPerson of [true, false]) {
          const hint = `${key} / ${high} / ${aspect} / ${firstPerson}`;
          expect(game.walkTo(stand, yaw, pitch), hint).toBe(true);
          game.firstPerson = firstPerson;
          const eye = game.walkCameraHeight() + 1.62;
          const door = new Vector3(at.x, eye - Math.tan(pitch) * distance(stand, at), at.z);
          const camera = new PerspectiveCamera(55, aspect, 0.12, 800);
          const chase = chaseState({ matches: false });
          for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
          camera.updateMatrixWorld(true);
          for (const mark of [door, sign]) {
            const screen = mark.clone().project(camera);
            expect(Math.max(Math.abs(screen.x), Math.abs(screen.y)), hint).toBeLessThan(0.95);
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
  }
});
