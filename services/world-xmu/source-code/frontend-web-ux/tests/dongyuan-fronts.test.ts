import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import {
  dongyuanAt,
  dongyuanComplexFront,
  dongyuanDiningFront,
  dongyuanFamilyFront,
  dongyuanFronts,
  dongyuanVisit,
} from "../src/pages/home/dongyuan-fronts";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { huaqiaoRoofs } from "../src/pages/home/huaqiao";
import { frameAt } from "../src/pages/home/lot-kit";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const court = { x: -385.57, z: -238.33 };
const gate = { x: -357.53, z: -355.33 };
const neighboringLot = { x: -317.61, z: -204.06 };
const point = ([x, z]: [number, number]) => ({ x, z });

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

test("the two dining records share outside guidance and preserve the adjacent references", () => {
  expect(dongyuanVisit("p389983")).toBe(dongyuanDiningFront);
  expect(dongyuanVisit("b389965")).toBe(dongyuanDiningFront);
  expect(dongyuanDiningFront.access.label).toContain("入口待核");
  expect(dongyuanVisit("p391222")).toBeUndefined();
  expect(dongyuanVisit("o560033616")).toBeUndefined();
  for (const front of dongyuanFronts) {
    expect(dongyuanAt(...front.walk)).toBe(front.key);
    expect(dongyuanVisit(front.key)).toBe(front);
  }
  expect(dongyuanAt(-317.46, -208.24)).toBeUndefined(); // Former shop stop.
  expect(dongyuanAt(-317.61, -204.06)).toBeUndefined(); // Unnamed neighbor.
  expect(dongyuanAt(-330.15, -236.26)).toBeUndefined(); // Tall wall at the old complex stop.
  expect(dongyuanAt(-326.2, -184.54)).toBeUndefined(); // Wrong side of the dining block.
});

for (const high of [false, true]) {
  test(`each exterior is reachable from the gate and court at ${high ? "high" : "low"} quality`, () => {
    const { game } = district(high);
    for (const front of dongyuanFronts) {
      const walk = point(front.walk);
      const entrance = point(front.look);
      expect(game.solid(walk.x, walk.z, 0.6)).toBe(false);
      const origins = front === dongyuanDiningFront ? [gate, court, neighboringLot] : [gate, court];
      for (const from of origins) {
        const steadyView = from === gate;
        expect(game.walkTo(from, 0)).toBe(true);
        const relocations = game.relocations;
        const guide = new WalkingGuide(game, { ...walk, entrance, pitch: front.pitch }, true);
        for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
        expect(guide.state).toBe("ready");
        guide.toggleFollow();
        const initialView = game.view;
        for (let i = 0; i < 2600 && guide.following && distance(game.player, walk) >= 0.4; i++) {
          const movement = guide.steer(0, 1, dt, steadyView);
          game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, true, false);
          if (i % 5 === 0) guide.update();
        }
        expect(distance(game.player, walk)).toBeLessThan(0.4);
        expect(game.walkingOnGround).toBe(true);
        expect(dongyuanAt(game.player.x, game.player.z)).toBe(front.key);
        expect(game.relocations).toBe(relocations);
        guide.dispose();
        if (steadyView) {
          expect(game.view).toBe(initialView);
          continue;
        }
        game.faceArrival(entrance, 0, front.pitch);
        for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
        const heading = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
        expect(Math.cos(game.view - heading)).toBeCloseTo(1, 3);
        game.manualView = 0.5;
        game.view += 0.3;
        game.tick(dt, 0, 0, false, false);
        expect(Math.cos(game.view - heading - 0.3)).toBeCloseTo(1, 3);
      }
    }
  });
}

test("the sign and the canopies are visible on the modeled approach and from the arrival frame", async () => {
  const { game, scene } = district(true);
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);
  function target(front: (typeof dongyuanFronts)[number]) {
    return new T.Vector3(front.look[0], front.lookY, front.look[1]);
  }
  function sight(eye: T.Vector3, focus: T.Vector3) {
    const ray = focus.clone().sub(eye);
    const cast = new T.Raycaster(eye, ray.clone().normalize(), 0, ray.length() - 0.23);
    const obstacle = cast.intersectObjects(scene.children, true)[0];
    if (obstacle)
      throw Error(
        JSON.stringify({
          eye: eye.toArray(),
          focus: focus.toArray(),
          hit: obstacle.point.toArray(),
          mesh: obstacle.object.name,
        }),
      );
  }
  for (const [x, z, front] of [
    [-369.38, -265.84, dongyuanFamilyFront], // Paving from the court, 30 m.
    [-330.7, -264.47, dongyuanComplexFront], // Road from the court, 30 m.
    [-329.01, -266.47, dongyuanComplexFront], // Road from the gate, 30 m.
    [-294.48, -177.5, dongyuanDiningFront], // South turn, before the porch.
  ] as const) {
    sight(new T.Vector3(x, terrainHeight(x, z) + 1.7, z), target(front));
  }
  for (const front of dongyuanFronts) {
    const walk = point(front.walk);
    const focus = target(front);
    const face = Math.atan2(focus.x - walk.x, walk.z - focus.z);
    for (const aspect of [1360 / 800, 412 / 870]) {
      for (const firstPerson of [true, false]) {
        expect(game.walkTo(walk, face, front.pitch)).toBe(true);
        game.firstPerson = firstPerson;
        const camera = new T.PerspectiveCamera(55, aspect, 0.12, 800);
        const chase = chaseState({ matches: false });
        for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
        camera.updateMatrixWorld(true);
        const projection = focus.clone().project(camera);
        expect(Math.abs(projection.x)).toBeLessThan(0.95);
        expect(Math.abs(projection.y)).toBeLessThan(0.95);
        expect(Math.abs(projection.z)).toBeLessThan(1);
        sight(camera.position, focus);
      }
    }
  }
});

test("the arrival camera clears the gold lettering above standing avatars on desktop and portrait screens", async () => {
  const { game } = district(true);
  const { walk, look, lookY, pitch } = dongyuanFamilyFront;
  const mark = point(look);
  const frame = frameAt(...look, huaqiaoRoofs[2]![2]);
  const panel = [-1.88, 1.88].flatMap((offset) => {
    const [x, z] = frame(offset, 0);
    return [lookY - 0.345, lookY + 0.345].map((y) => new T.Vector3(x, y, z));
  });
  const loader = new GLTFLoader();
  for (const character of ["qingxian", "lingchuan", "changfeng"] as const) {
    const file = Bun.file(new URL(`../public/assets/${character}.glb`, import.meta.url));
    const { scene: avatar, animations } = await loader.parseAsync(await file.arrayBuffer(), "");
    const idle = new T.AnimationMixer(avatar);
    idle.clipAction(T.AnimationClip.findByName(animations, "Idle")!).play();
    idle.setTime(0.5);
    avatar.updateMatrixWorld(true);
    const { min, max } = new T.Box3().setFromObject(avatar, true);
    game.character = character;
    for (const aspect of [1124 / 662, 360 / 900]) {
      const stop = { x: walk[0] + 0.4, z: walk[1] - 0.4 };
      const heading = Math.atan2(mark.x - stop.x, stop.z - mark.z);
      expect(game.walkTo(stop, heading, pitch)).toBe(true);
      game.firstPerson = false;
      game.faceArrival(mark, 0, pitch);
      const camera = new T.PerspectiveCamera(55, aspect, 0.12, 800);
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 120; i++) {
        game.tick(dt, 0, 0, false, false);
        follow(game, camera, chase, dt);
      }
      camera.updateMatrixWorld(true);
      const sign = panel.map((corner) => corner.clone().project(camera));
      expect(
        sign.every(({ x, y, z }) => Math.abs(x) < 0.95 && Math.abs(y) < 0.92 && Math.abs(z) < 1),
      ).toBe(true);
      const axis = new T.Vector3(0, 1, 0);
      const feet = new T.Vector3(game.player.x, game.height + 0.022, game.player.z);
      const top = [min.x, max.x].flatMap((x) =>
        [min.z, max.z].map(
          (z) =>
            new T.Vector3(x, max.y, z)
              .applyAxisAngle(axis, Math.PI - game.player.yaw)
              .add(feet)
              .project(camera).y,
        ),
      );
      const bodyTop = Math.max(...top);
      expect(Math.min(...sign.map(({ y }) => y))).toBeGreaterThan(bodyTop + 0.02);
      const arrivalEye = camera.position.y;
      game.manualView = 0.5;
      for (let i = 0; i < 120; i++) {
        game.tick(dt, 0, 0, false, false);
        follow(game, camera, chase, dt);
      }
      expect(game.framingArrival).toBe(false);
      expect(arrivalEye - camera.position.y).toBeGreaterThan(0.5);
    }
  }
});
