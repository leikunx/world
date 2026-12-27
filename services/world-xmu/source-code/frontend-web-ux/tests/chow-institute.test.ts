import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import {
  chowAt,
  chowInstitute,
  chowSign,
  chowTour,
  chowVisit,
  wiseInstitute,
} from "../src/pages/home/chow-institute";
import { economicsFront, economicsKey } from "../src/pages/home/economics-front";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { sanweiCafeReference, wangYananCafeReference } from "../src/pages/home/nearby-facilities";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const [x, z] = chowInstitute.walk;
const start = { x, z };
const [lookX, lookZ] = chowInstitute.look;
const entrance = { x: lookX, z: lookZ };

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
      // Load the same outdoor steps and solid building outlines as normal play.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

test("the N-wing sign has an independent outdoor target", () => {
  expect(chowAt(...chowInstitute.walk)).toBe(chowInstitute.key);
  expect(chowAt(...economicsFront.walk)).toBeUndefined();
  expect(chowAt(-1067.46, -553.66)).toBeUndefined();
  expect(chowVisit(chowInstitute.key)).toBe(chowInstitute);
  expect(chowVisit(economicsKey)).toBeUndefined();
  expect(chowVisit(wiseInstitute.key)).toBeUndefined();
  expect(chowTour.building).toBe("经济楼 N 座");
  expect(chowInstitute.access.hint).toContain("仅开放楼外");
  expect(wiseInstitute.access.hint).toContain("独立入口待核");
  expect(sanweiCafeReference.parentKey).toBe(economicsKey);
  expect(wangYananCafeReference.parentKey).toBe(economicsKey);
});

for (const high of [false, true]) {
  test(`three approaches reach the courtyard with ${high ? "high" : "low"} quality`, () => {
    const { game } = district(high);
    expect(game.solid(x, z, 0.6)).toBe(false);
    for (const [origin, steady] of [
      [{ x: -1160.14, z: -293.69 }, false], // Inside Qunxian Gate
      [{ x: -991.22, z: -479.29 }, true], // Yixuan Hall forecourt
      [{ x: -845.21, z: -429.46 }, false], // Library south approach
    ] as const) {
      expect(game.walkTo(origin, 0)).toBe(true);
      const relocations = game.relocations;
      const guide = new WalkingGuide(
        game,
        { ...start, entrance, pitch: chowInstitute.pitch },
        true,
      );
      for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      const initialView = game.view;
      for (let i = 0; i < 3850 && guide.following && distance(game.player, start) >= 0.4; i++) {
        const movement = guide.steer(0, 1, dt, steady);
        game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, true, false);
        if (i % 5 === 0) guide.update();
      }
      expect(distance(game.player, start)).toBeLessThan(0.4);
      expect(game.walkingOnGround).toBe(true);
      expect(chowAt(game.player.x, game.player.z)).toBe(chowInstitute.key);
      expect(game.relocations).toBe(relocations);
      guide.dispose();
      if (steady) {
        expect(game.view).toBe(initialView);
        continue;
      }

      game.faceArrival(entrance, 0, chowInstitute.pitch);
      for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
      const heading = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
      expect(Math.cos(game.view - heading)).toBeCloseTo(1, 3);
      game.manualView = 0.5;
      game.view += 0.32;
      game.tick(dt, 0, 0, false, false);
      expect(Math.cos(game.view - heading - 0.32)).toBeCloseTo(1, 3);
    }
  });
}

test("the close-up and both player cameras frame the red sign without model occlusion", async () => {
  const { game, scene } = district(true);
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  const sign = scene.getObjectByName(chowSign.mesh);
  expect(sign).toBeInstanceOf(T.Mesh);
  if (!(sign instanceof T.Mesh)) throw Error("Chow Institute sign missing");
  scene.updateMatrixWorld(true);
  expect(sign.position.x).toBeCloseTo(chowSign.x, 3);
  expect(sign.position.z).toBeCloseTo(chowSign.z, 3);
  expect(sign.position.y).toBeCloseTo(chowSign.y, 3);
  const { width, height } = sign.geometry.parameters;
  const corners = [-0.46, 0.46].flatMap((u) =>
    [-0.38, 0.38].map((v) =>
      new T.Vector3(u * width, v * height, 0).applyMatrix4(sign.matrixWorld),
    ),
  );
  const camera = new T.PerspectiveCamera(55, 1360 / 800, 0.12, 800);
  function checkSign() {
    camera.updateMatrixWorld(true);
    for (const point of corners) {
      const projected = point.clone().project(camera);
      expect(Math.abs(projected.x)).toBeLessThan(0.96);
      expect(Math.abs(projected.y)).toBeLessThan(0.92);
      expect(Math.abs(projected.z)).toBeLessThan(1);
      const ray = point.clone().sub(camera.position);
      const cast = new T.Raycaster(
        camera.position,
        ray.clone().normalize(),
        0,
        ray.length() - 0.06,
      );
      expect(cast.intersectObjects(scene.children, true)).toHaveLength(0);
    }
  }
  for (const [ex, ey, ez, tx, ty, tz, fov] of chowTour.views) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(ex, ey, ez);
    camera.lookAt(tx, ty, tz);
    checkSign();
  }
  for (const aspect of [1360 / 800, 412 / 870]) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    for (const firstPerson of [true, false]) {
      game.walkTo(start, chowInstitute.heading, chowInstitute.pitch);
      game.firstPerson = firstPerson;
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
      checkSign();
    }
  }
});
