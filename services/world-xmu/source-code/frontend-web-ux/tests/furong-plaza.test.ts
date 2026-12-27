import { expect, test } from "bun:test";
import * as T from "three";
import { directoryPlaces, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { furongHouses } from "../src/pages/home/furong-plan";
import {
  furongGroupPlace,
  furongPlazaFraming,
  furongPlazaPlaces,
} from "../src/pages/home/furong-plaza";
import { furongTour } from "../src/pages/home/furong-tour";
import { distance, Game, type Point } from "../src/pages/home/game";
import { frameAt } from "../src/pages/home/lot-kit";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";
import { wing } from "../src/pages/home/ziqin-frame";

const dt = 1 / 60;
const [fourth, ziqin] = furongPlazaPlaces;
const start = { x: -445.18, z: -130.82 };
const approach = [
  { x: -461.41, z: -150.29 },
  { x: -456.57, z: -144.49 },
  { x: -449.25, z: -135.71 },
];
const heading = ({ look: [u, v] }: (typeof furongPlazaPlaces)[number]) =>
  Math.atan2(u - start.x, start.z - v);

function district() {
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
  const game = new Game();
  const scene = new T.Scene();
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(scene, game, true, new T.CanvasTexture(canvas))) {
      // Use the walking scene and collision surfaces.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

function walk(game: Game, from: Point, to: Point) {
  expect(game.walkTo(from, 0)).toBe(true);
  expect(distance(game.player, from)).toBeLessThan(0.01);
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 2700 && guide.following && distance(game.player, to) >= 0.35; i++) {
    const move = guide.steer(0, 1, dt, false);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
  }
  expect(distance(game.player, to)).toBeLessThan(0.4);
  expect(game.walkingOnGround).toBe(true);
  expect(game.relocations).toBe(relocations);
}

test("the dorm directory shares the F2 approach and the two photo directions share one plaza stop", () => {
  expect(furongGroupPlace).toMatchObject({
    key: "furong-dorm",
    name: "芙蓉宿舍楼群",
    aliases: ["芙蓉宿舍"],
    x: -469,
    z: -251,
    view: "?scene=furong-arcades",
    noStamp: true,
  });
  for (const query of ["芙蓉宿舍楼群", "芙蓉宿舍"]) {
    expect(searchPlaces(query, "居住")[0]).toBe(furongGroupPlace);
  }
  expect(directoryPlaces.filter(({ key }) => key === furongGroupPlace.key)).toHaveLength(1);
  expect(furongTour.aliases).toContain(furongGroupPlace.name);
  expect(furongTour.aliases).toContain("芙蓉宿舍");
  expect(furongTour.chapters).toHaveLength(13);
  expect(furongTour.views).toHaveLength(13);
  for (const place of furongPlazaPlaces) {
    expect(place).toMatchObject({ ...start, walk: [start.x, start.z], noStamp: true });
    expect(searchPlaces(place.name, "景观")[0]).toBe(place);
    const [x, z] = place.look;
    expect(walkTarget(place)).toMatchObject({
      ...start,
      entrance: { x, z },
      arrivalHint: place.access.hint,
      pitch: place.pitch,
    });
  }
  expect(Math.cos(heading(fourth) - heading(ziqin))).toBeLessThan(-0.9);

  const { game } = district();
  for (const { x, z } of [...approach, start]) expect(game.solid(x, z, 0.33)).toBe(false);
  walk(game, approach[0]!, start);
  expect(game.height).toBeCloseTo(terrainHeight(start.x, start.z), 1);
  for (const place of furongPlazaPlaces) {
    const [x, z] = place.look;
    game.faceArrival({ x, z }, 0, place.pitch);
    for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
    const expected = Math.atan2(x - game.player.x, game.player.z - z);
    expect(Math.cos(game.view - expected)).toBeCloseTo(1, 4);
    expect(distance(game.player, start)).toBeLessThan(0.75);
  }
  const [x, z] = furongGroupPlace.walk;
  walk(game, { x: -475.84, z: -231.62 }, { x: x!, z: z! });
});

function plazaMeshes(scene: T.Scene) {
  const area = new T.Box3(new T.Vector3(-520, 8, -173), new T.Vector3(-405, 31, -105));
  const meshes: T.Mesh[] = [];
  const box = new T.Box3();
  const matrix = new T.Matrix4();
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh) || child.userData.ground || !child.visible) return;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    const bounds = child.geometry.boundingBox!;
    if (!(child instanceof T.InstancedMesh)) {
      if (box.copy(bounds).applyMatrix4(child.matrixWorld).intersectsBox(area)) meshes.push(child);
      return;
    }
    for (let i = 0; i < child.count; i++) {
      child.getMatrixAt(i, matrix).premultiply(child.matrixWorld);
      if (!box.copy(bounds).applyMatrix4(matrix).intersectsBox(area)) continue;
      const mesh = new T.Mesh(child.geometry, child.material);
      mesh.matrixWorld.copy(matrix);
      meshes.push(mesh);
    }
  });
  return meshes;
}

function landmark(x: number, z: number, yaw: number, floor: number) {
  const frame = frameAt(x, z, yaw);
  return (u: number, v: number, y: number) => {
    const [x, z] = frame(u, v);
    return new T.Vector3(x, floor + y, z);
  };
}

test("both plaza views offset the portrait and desktop walker and fit the building features", () => {
  const { game, scene } = district();
  const meshes = plazaMeshes(scene);
  const [hx, hz, yaw] = furongHouses[3];
  const hall = landmark(hx, hz, yaw, 10.061);
  const centre = landmark(wing.x, wing.z, wing.yaw, 11);
  const fourthFeatures = [
    hall(0, 8.58, 14.55), // Gable.
    hall(0, 8.58, 10.2), // Upper window.
    hall(0, 8.77, 1.95), // Wrought-iron arch.
    hall(2.86, 9.51, 3.25), // The lantern opposite the avatar.
    hall(-6, 8.55, 11.7),
    hall(6, 8.55, 11.7),
  ];
  const canopy = [centre(-24.77, 16.39, 17.7), centre(7.95, 16.25, 17.7), centre(17.9, 4.52, 17.7)];
  const pillar = centre(17.54, 9.23, 13);
  const glass = centre(10.1, 8.08, 6.8);
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new T.PerspectiveCamera(61, aspect, 0.1, 3000);
    const chase = chaseState({ matches: false });
    for (const place of furongPlazaPlaces) {
      const yaw = heading(place);
      expect(game.walkTo(start, yaw, place.pitch)).toBe(true);
      for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      const { x, y, z } = camera.position;
      expect(game.solid(x, z, 0.16, y - terrainHeight(x, z))).toBe(false);
      expect(game.walks?.camera(x, z, y)).toBeFalsy();
      const avatar = (height: number) => new T.Vector3(start.x, game.height + height, start.z);
      const bodyX = avatar(1.15).project(camera).x;
      expect(bodyX).toBeGreaterThan(-0.41);
      expect(bodyX).toBeLessThan(-0.25);
      expect(avatar(0.06).project(camera).y).toBeGreaterThan(-0.95);
      expect(avatar(1.73).project(camera).y).toBeLessThan(0.8);
      const body = new T.Box3(
        avatar(0).add(new T.Vector3(-0.29, 0, -0.29)),
        avatar(1.76).add(new T.Vector3(0.29, 0, 0.29)),
      );
      const features = place === fourth ? fourthFeatures : [...canopy, pillar, glass];
      for (const feature of features) {
        const frame = feature.clone().project(camera);
        expect(Math.abs(frame.x)).toBeLessThan(0.93);
        expect(Math.abs(frame.y)).toBeLessThan(0.83);
        const delta = feature.clone().sub(camera.position);
        const ray = new T.Raycaster(
          camera.position,
          delta.clone().normalize(),
          0,
          delta.length() - 0.5,
        );
        // The west fascia already runs behind the street trees. Keep
        // the walker clear of the central and east canopy and the entrance.
        if (feature !== canopy[0]) expect(ray.ray.intersectsBox(body)).toBe(false);
        if (place === fourth || feature === pillar)
          expect(ray.intersectObjects(meshes)).toEqual([]);
      }
    }
    const angle = heading(ziqin);
    game.manualView = 1;
    game.view += Math.PI / 2;
    for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
    expect(chase.shoulder).toBeLessThan(0.001);
    expect(game.view).toBeCloseTo(angle + Math.PI / 2);
    expect(furongPlazaFraming(start.x, start.z, angle, aspect, 66, 4, 1)).toBeUndefined();
    expect(furongPlazaFraming(start.x + 3, start.z, angle, aspect, 66, 4, 0)).toBeUndefined();
    game.firstPerson = true;
    game.view = angle;
    follow(game, camera, chase, dt);
    expect(camera.position.x).toBeCloseTo(start.x, 5);
    expect(camera.position.z).toBeCloseTo(start.z, 5);
  }
});
