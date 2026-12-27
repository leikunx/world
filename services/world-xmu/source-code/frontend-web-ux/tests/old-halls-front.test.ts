import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { around, siteById } from "../../backend-service/social-sites";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import {
  oldHallAt,
  oldHallHint,
  oldHallName,
  oldHallPlates,
  oldHallVisit,
} from "../src/pages/home/old-halls-front";
import { exteriorAt } from "../src/pages/home/outdoor-visit";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const halls = [
  { key: "b382371", name: "同安一", start: { x: -995.83, z: -341.28 } },
  { key: "b382380", name: "同安二", start: { x: -1092.27, z: -351.51 } },
  { key: "b380569", name: "囊萤楼", start: { x: -1057.51, z: -282.95 } },
];
const dt = 1 / 60;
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
      // Instantiate the playable road, terrain, steps and fixed obstacles.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

for (const high of [false, true]) {
  test(`each review route reaches its own exterior and faces its doorway at ${high ? "high" : "low"} quality`, () => {
    const { game } = district(high);
    for (const { key, name, start } of halls) {
      const [place] = searchPlaces(name, "");
      expect(place?.key).toBe(key);
      const visit = oldHallVisit(key)!;
      const target = walkTarget(place!);
      const stop = point(visit.walk);
      const entrance = point(visit.look);
      expect(target).toMatchObject({ ...stop, entrance, pitch: visit.pitch });
      expect(game.solid(stop.x, stop.z, 0.6)).toBe(false);
      expect(game.walkTo(start, 0)).toBe(true);
      expect(game.player).toMatchObject(start);
      const guide = new WalkingGuide(game, target, true);
      for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      const relocations = game.relocations;
      for (let i = 0; i < 1800 && guide.following && distance(game.player, stop) >= 0.4; i++) {
        const movement = guide.steer(0, 1, dt, false);
        game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, true, false);
        if (i % 5 === 0) guide.update();
      }
      expect(distance(game.player, stop)).toBeLessThan(0.4);
      expect(exteriorAt(game.player.x, game.player.z)).toBe(key);
      expect(game.walkingOnGround).toBe(true);
      expect(game.relocations).toBe(relocations);

      game.faceArrival(entrance, 0, visit.pitch);
      for (let i = 0; i < 100; i++) game.tick(dt, 0, 0, false, false);
      const yaw = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
      expect(Math.cos(game.view - yaw)).toBeCloseTo(1, 3);
      expect(game.pitch).toBeCloseTo(visit.pitch, 3);

      for (let i = 0; i < 150; i++) game.tick(dt, 0, 1, false, false);
      expect(distance(game.player, stop)).toBeGreaterThan(1);
      expect(game.solid(entrance.x, entrance.z, 0.35)).toBe(true);
      expect(exteriorAt(game.player.x, game.player.z)).toBe(key);
      expect(game.walkingOnGround).toBe(true);
      for (let i = 0; i < 150 && distance(game.player, stop) > 0.55; i++)
        game.tick(dt, 0, -1, false, false);
      expect(distance(game.player, stop)).toBeLessThan(0.55);
      expect(game.relocations).toBe(relocations);
      expect(game.stampArrival).toBeUndefined();
    }
  });
}

test("porch labels distinguish the three halls from neighbouring places and the old arrival points", () => {
  for (const { key, name } of halls) {
    expect(oldHallName(key)).toBe(name);
    expect(oldHallHint(key)).toStartWith(name + " · ");
    expect(siteById(key)?.name).toBe(name);
    expect(oldHallAt(...oldHallVisit(key)!.walk)).toBe(key);
  }
  const [exhibit] = searchPlaces("革命史馆", "");
  expect(exhibit?.key).toBe("b382371");
  expect(exhibit?.view).toBe("?scene=museums&angle=7");
  const [aed] = searchPlaces("AED（校史馆走廊）", "");
  expect(aed).toMatchObject({ key: "p395591", noStamp: true });
  const arcade = point(oldHallVisit("b382371")!.walk);
  expect(
    around({ ...arcade, y: terrainHeight(arcade.x, arcade.z) })
      .slice(0, 2)
      .map(({ site }) => site.key),
  ).toEqual(["b382373", "b382371"]);
  expect(oldHallAt(-1042.93, -278.75)).toBe("b382371");
  for (const [x, z] of [
    [-1045.16, -264.69], // Old stop across the palm walk.
    [-1057.51, -282.95], // AED exterior reference.
    [-1058.6, -283.2], // AED map approach.
    [-1017, -344], // Lane beside 同安二.
    [-995.83, -341.28], // 台湾研究院.
    [-978.1, -243.6], // 群贤一.
    [-1099.04, -342.7], // Old stop facing the mailbox.
    [-1114.2, -307.6], // Existing north porch of 囊萤楼.
  ] as const)
    expect(oldHallAt(x, z)).toBeUndefined();
  for (const key of ["p395591", "m389795", "b382373", "b388347"])
    expect(oldHallVisit(key)).toBeUndefined();
});

function nearbyParts(scene: T.Scene, center: T.Vector3) {
  const area = new T.Box3().setFromCenterAndSize(center, new T.Vector3(24, 12, 24));
  const bounds = new T.Box3();
  const matrix = new T.Matrix4();
  const parts: T.Mesh[] = [];
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || !child.visible || child.userData.ground) return;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    const box = child.geometry.boundingBox!;
    if (!(child instanceof T.InstancedMesh)) {
      if (bounds.copy(box).applyMatrix4(child.matrixWorld).intersectsBox(area)) parts.push(child);
      return;
    }
    for (let i = 0; i < child.count; i++) {
      child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
      if (!bounds.copy(box).applyMatrix4(matrix).intersectsBox(area)) continue;
      const part = new T.Mesh(child.geometry, child.material);
      part.matrixWorld.copy(matrix);
      parts.push(part);
    }
  });
  return parts;
}

test("existing bay and canopy plaques fit and remain unobstructed at the normal camera positions", async () => {
  const { game, scene } = district(true);
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  scene.updateMatrixWorld(true);
  const signs = new T.Scene();
  const obstacleCount = game.obstacles.length;
  oldHallPlates(new Campus(signs, game));
  expect(game.obstacles).toHaveLength(obstacleCount);
  signs.updateMatrixWorld(true);

  for (const { key } of halls) {
    const visit = oldHallVisit(key)!;
    const [x, z] = visit.walk;
    const [lookX, lookZ] = visit.look;
    const yaw = Math.atan2(lookX - x, z - lookZ);
    const name = signs.getObjectByName(key + "-guide-name") as T.Mesh<T.PlaneGeometry>;
    const guide = signs.getObjectByName(key + "-guide") as T.Mesh<T.PlaneGeometry>;
    const parts = nearbyParts(scene, name.position);
    for (const firstPerson of [true, false]) {
      for (const aspect of [1360 / 800, 412 / 870]) {
        expect(game.walkTo({ x, z }, yaw, visit.pitch)).toBe(true);
        game.firstPerson = firstPerson;
        const camera = new T.PerspectiveCamera(61, aspect, 0.12, 800);
        const chase = chaseState({ matches: false });
        for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
        camera.updateMatrixWorld(true);

        const doorPanel = new T.Vector3(
          lookX,
          name.position.y - (key === "b382371" ? 0 : 1.35),
          lookZ,
        );
        const direction = doorPanel.clone().sub(camera.position);
        const doorway = new T.Raycaster(
          camera.position,
          direction.clone().normalize(),
          0,
          direction.length() + 0.16,
        ).intersectObjects(parts, false)[0];
        expect(doorway?.point.distanceTo(doorPanel)).toBeLessThan(0.16);

        for (const sign of [name, guide]) {
          const { width, height } = sign.geometry.parameters;
          for (const u of [-width / 2, 0, width / 2]) {
            for (const v of [-height / 2, height / 2]) {
              const corner = new T.Vector3(u, v, 0).applyMatrix4(sign.matrixWorld);
              const screen = corner.clone().project(camera);
              expect(Math.abs(screen.x)).toBeLessThan(0.85);
              expect(Math.abs(screen.y)).toBeLessThan(0.85);
              const ray = corner.sub(camera.position);
              const sight = new T.Raycaster(
                camera.position,
                ray.clone().normalize(),
                0,
                ray.length() - 0.012,
              );
              expect(sight.intersectObjects(parts, false)).toHaveLength(0);
            }
          }
        }
      }
    }
  }
});
