import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { around, siteById } from "../../backend-service/social-sites";
import { gradeBuildings } from "../src/pages/home/building-grades";
import {
  chemistryAnnex,
  chemistryApproach,
  chemistryFronts,
  chemistryWalk,
} from "../src/pages/home/chemistry-fronts";
import { Campus } from "../src/pages/home/campus";
import { hallFront, hallKey, hallLocal, hallStairs } from "../src/pages/home/chemistry-plan";
import { chemistrySigns } from "../src/pages/home/chemistry-signs";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { inside, map } from "../src/pages/home/geography";
import { bayWidth, frontagePlan, porchLevel } from "../src/pages/home/porch-plan";
import { prepareSign } from "../src/pages/home/signs";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const lu = { x: -1115.75, z: -452.51 };
const courtyard = { x: -1035.88, z: -409.83 };
const sideWall = { x: -1037.5, z: -385.63 };
const westSide = { x: -1094.57, z: -349.91 };
const dt = 1 / 60;
const point = ([x, z]: readonly number[]) => ({ x: x!, z: z! });

type Front = (typeof chemistryFronts)[number];
const depth = (front: Front, p: Point) => (p.x - front.x) * front.sin + (p.z - front.z) * front.cos;
const approach = (front: Front) => (front.key === chemistryAnnex.key ? undefined : front.key);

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
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

function guideTo(game: Game, front: Front) {
  const stop = point(front.walk);
  const entrance = point(front.look);
  const guide = new WalkingGuide(game, { ...stop, entrance, pitch: front.pitch }, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  const relocations = game.relocations;
  let grounded = true;
  for (let i = 0; i < 95 / dt && guide.following && distance(game.player, stop) >= 0.4; i++) {
    const input = guide.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    grounded &&= game.walkingOnGround;
  }
  expect(guide.following).toBe(true);
  expect(distance(game.player, stop)).toBeLessThan(0.4);
  game.faceArrival(entrance, 0, front.pitch);
  for (let i = 0; i < 120; i++) game.tick(dt, 0, 0, false, false);
  const yaw = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
  expect(Math.cos(game.view - yaw)).toBeCloseTo(1, 3);
  expect(game.pitch).toBeCloseTo(front.pitch, 3);
  expect(grounded && game.walkingOnGround).toBe(true);
  expect(game.relocations).toBe(relocations);
  expect(chemistryApproach(game.player.x, game.player.z)).toBe(approach(front));
  expect(game.stampArrival).toBeUndefined();
}

for (const high of [false, true])
  test(`chemistry walking reaches the building, hall forecourt and annex at quality ${high ? "high" : "low"}`, () => {
    const { game } = district(high);
    const [chem, hall] = chemistryFronts;
    expect(game.walkTo(lu, -3.1392)).toBe(true);
    expect(game.player).toMatchObject(lu);
    guideTo(game, chem!);
    guideTo(game, hall!);
    guideTo(game, chem!);
    for (const start of [sideWall, westSide]) {
      expect(game.walkTo(start, 0)).toBe(true);
      expect(game.player).toMatchObject(start);
      guideTo(game, hall!);
    }
    guideTo(game, chemistryAnnex);
  });

for (const high of [false, true])
  test(`the chemistry building and annex hold the closed thresholds at quality ${high ? "high" : "low"}`, () => {
    const { game } = district(high);
    for (const front of [chemistryFronts[0]!, chemistryAnnex]) {
      const stop = point(front.walk);
      expect(game.walkTo(stop, -front.yaw, front.pitch)).toBe(true);
      const relocations = game.relocations;
      let supported = false;
      for (let i = 0; i < 150; i++) {
        game.tick(dt, 0, 1, false, false);
        supported ||= !!game.footSupport;
      }
      expect(supported).toBe(true);
      expect(depth(front, game.player)).toBeGreaterThan(0.65);
      expect(depth(front, game.player)).toBeLessThan(1.6);
      expect(chemistryApproach(game.player.x, game.player.z)).toBe(approach(front));
      let backing = 0;
      while (depth(front, game.player) < 5.5 && backing++ < 200) game.tick(dt, 0, -1, false, false);
      expect(distance(game.player, stop)).toBeLessThan(0.3);
      expect(game.relocations).toBe(relocations);
      expect(game.walkingOnGround).toBe(true);
      const matches = around({ ...game.player, y: game.height });
      expect(matches.some(({ site }) => site.key === front.key)).toBe(front !== chemistryAnnex);
    }
  });

function nearbyParts(scene: T.Object3D, center: T.Vector3) {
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

test("the chemistry building and annex retain visible doors and the building guide plate", async () => {
  const { game, scene } = district(true);
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);
  const labels = new T.Scene();
  chemistrySigns(new Campus(labels, game));
  labels.updateMatrixWorld(true);
  const lots = [
    { front: chemistryFronts[0]!, id: 156165997, edge: 8 },
    { front: chemistryAnnex, id: 156412908, edge: 0 },
  ];
  for (const { front, id, edge } of lots) {
    const { key } = front;
    const outline = map.buildings.find(([building]) => building === id)![2];
    const facade = frontagePlan(outline, bayWidth(id), id)[edge]!;
    const stop = point(front.walk);
    const door = point(front.look);
    expect(inside(outline, stop.x, stop.z)).toBe(false);
    expect(game.solid(door.x, door.z, 0.35)).toBe(true);
    const glass = new T.Vector3(door.x, porchLevel(facade) + 1.56, door.z);
    const axis = new T.Vector3(front.cos, 0, -front.sin);
    const parts = nearbyParts(scene, glass);
    const modelParts = nearbyParts(model, glass);
    const forward = new T.Vector3(front.sin, 0, front.cos);
    const origin = new T.Vector3(front.x, front.base, front.z);
    function surfaceAt(y: number) {
      const p = origin.clone().addScaledVector(forward, 4);
      p.y += y;
      const sight = new T.Raycaster(p, forward.clone().negate(), 0, 4);
      const [surface] = sight.intersectObjects(modelParts, false);
      return surface?.point.clone().sub(origin).dot(forward);
    }
    expect(surfaceAt(2.91)).toBeCloseTo(0.659, 2);
    expect(surfaceAt(3.388)).toBeCloseTo(2.106, 2);
    expect(surfaceAt(3.57)).toBeCloseTo(2.356, 2);
    const signs =
      front === chemistryAnnex
        ? []
        : [
            labels.getObjectByName(`${key}-guide`) as T.Mesh<T.PlaneGeometry>,
            labels.getObjectByName(`${key}-guide-name`) as T.Mesh<T.PlaneGeometry>,
          ];
    expect(game.walkTo(stop, -front.yaw, front.pitch)).toBe(true);
    for (const aspect of [1360 / 800, 412 / 870]) {
      for (const firstPerson of [true, false]) {
        game.firstPerson = firstPerson;
        const camera = new T.PerspectiveCamera(61, aspect, 0.12, 800);
        const chase = chaseState({ matches: false });
        for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
        camera.updateMatrixWorld();
        for (const sign of signs) {
          const { width, height } = sign.geometry.parameters;
          expect(sign.position.y - height / 2 - front.base).toBeGreaterThan(2.745);
          expect(sign.position.y + height / 2 - front.base).toBeLessThan(3.075);
          for (const x of [-width / 2, width / 2]) {
            for (const y of [-height / 2, height / 2]) {
              const corner = new T.Vector3(x, y, 0).applyMatrix4(sign.matrixWorld);
              const screen = corner.clone().project(camera);
              expect(Math.abs(screen.x)).toBeLessThan(0.9);
              expect(Math.abs(screen.y)).toBeLessThan(0.88);
              const ray = corner.sub(camera.position);
              const sight = new T.Raycaster(
                camera.position,
                ray.clone().normalize(),
                0,
                ray.length() - 0.02,
              );
              expect(sight.intersectObjects(parts, false)).toHaveLength(0);
            }
          }
        }
        for (const side of [-0.655, 0.655]) {
          const panel = glass.clone().addScaledVector(axis, side);
          const screen = panel.clone().project(camera);
          expect(Math.abs(screen.x)).toBeLessThan(0.85);
          expect(Math.abs(screen.y)).toBeLessThan(0.75);
          const ray = panel.clone().sub(camera.position);
          const sight = new T.Raycaster(
            camera.position,
            ray.clone().normalize(),
            0,
            ray.length() + 0.05,
          );
          const [surface] = sight.intersectObjects(parts, false);
          expect(surface?.point.distanceTo(panel)).toBeLessThan(0.05);
        }
      }
    }
  }
});

test("frontage resolves only the two existing building IDs and their manual stamps", () => {
  expect(chemistryFronts.map(({ key }) => key)).toEqual(["b382394", "b387933"]);
  const annex = point(chemistryAnnex.walk);
  const foot = point(hallFront.walk);
  const local = hallLocal(foot.x, foot.z);
  expect(chemistryWalk(hallKey)?.walk).toEqual(hallFront.walk);
  expect(Math.abs(local.u)).toBeLessThan(0.01);
  expect(local.v).toBeGreaterThan(hallStairs.foot + 3);
  expect(distance(foot, annex)).toBeGreaterThan(25);
  for (const front of chemistryFronts) {
    const { x, z } = point(front.walk);
    expect(chemistryApproach(x, z)).toBe(front.key);
    expect(chemistryWalk(front.key)?.look).toEqual(front.look);
    const list = around({ x, z, y: terrainHeight(x, z) });
    expect(list[0]?.site).toEqual(siteById(front.key));
    expect(siteById(front.key)?.name).toBe(front.name);
    expect(chemistryApproach(front.x - front.sin * 2, front.z - front.cos * 2)).toBeUndefined();
  }
  for (const p of [lu, courtyard, westSide, annex, point(chemistryAnnex.look)]) {
    expect(chemistryApproach(p.x, p.z)).toBeUndefined();
  }
  expect(siteById(chemistryAnnex.key)).toBeUndefined();
  expect(chemistryWalk(chemistryAnnex.key)).toBeUndefined();
  expect(chemistryWalk("b382392")).toBeUndefined();
});

test("the runtime plates use game guide text and retain the drawing state", () => {
  const scene = new T.Scene();
  const game = new Game();
  const campus = new Campus(scene, game);
  campus.place(7, 9, 1.2);
  campus.base = 4;
  campus.lot = "saved lot";
  chemistrySigns(campus);
  expect([campus.ox, campus.oz, campus.axis, campus.base, campus.lot]).toEqual([
    7,
    9,
    1.2,
    4,
    "saved lot",
  ]);
  expect(game.obstacles).toHaveLength(0);
  expect(scene.children).toHaveLength(2);
  expect(campus.bins.get(campus.block)).toHaveLength(1);
  for (const key of [hallKey, chemistryAnnex.key]) {
    expect(scene.getObjectByName(`${key}-guide`)).toBeUndefined();
    expect(scene.getObjectByName(`${key}-guide-name`)).toBeUndefined();
  }

  const painted: string[] = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        getContext: () => ({
          scale() {},
          fillRect() {},
          fillText: (text: string) => painted.push(text),
        }),
      }),
    },
  });
  try {
    scene.updateMatrixWorld(true);
    for (const front of chemistryFronts.slice(0, 1)) {
      const camera = new T.PerspectiveCamera(61, 1.7, 0.12, 800);
      for (const id of [`${front.key}-guide`, `${front.key}-guide-name`]) {
        const sign = scene.getObjectByName(id) as T.Mesh;
        camera.position
          .copy(sign.position)
          .addScaledVector(new T.Vector3(front.sin, 0, front.cos), 5);
        camera.lookAt(sign.position);
        camera.updateMatrixWorld();
        prepareSign(sign, camera, 800);
      }
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  expect(painted).toEqual(["游戏导览", "化学楼"]);
  const exportScene = new T.Scene();
  exportScene.userData.recordLot = () => {};
  chemistrySigns(new Campus(exportScene, new Game()));
  expect(exportScene.children).toHaveLength(0);
});
