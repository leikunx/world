import { expect, test } from "bun:test";
import * as T from "three";
import { type Occluder, firstHit, nearby } from "./camera-occlusion";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chemistryLensBlocked, chemistrySightAt } from "../src/pages/home/chemistry-camera";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { campusScene } from "./campus-fixture";
import { terrainHeight } from "../src/pages/home/relief";

const dt = 1 / 60;
const aspects = [1360 / 800, 390 / 844];
const door = { x: -1116.35, z: -448.28, view: 2.935, pitch: 0.025 };
const rearDoor = { x: -1087.47, z: -355.31, view: 0.803, pitch: -0.11 };
const rearStair = {
  x: -1088.2558538133774,
  z: -355.71063924532297,
  view: -11.7631074,
  pitch: -0.11,
};
const rearStops = [
  { ...rearStair, x: -1086.8132579609494, z: -355.0113055003198 },
  { ...rearStair, x: -1086.8112371618029, z: -355.0103026450678 },
] as const;
const adjacent = { x: -1041.286, z: -456.983, view: 3.134, pitch: -0.02 };

type Pose = typeof door;

async function loadBuildings() {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  scene.updateMatrixWorld(true);
  return scene;
}

const model = loadBuildings();

function vicinity({ x, z }: { x: number; z: number }) {
  return new T.Box3().setFromCenterAndSize(new T.Vector3(x, 9.5, z), new T.Vector3(18, 8, 18));
}

function locate(game: Game, pose: Pose) {
  expect(game.teleport(pose, pose.view, pose.pitch)).toBe(true);
  Object.assign(game, { view: pose.view, pitch: pose.pitch, manualView: 100, closeCamera: false });
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
}

function visibleFigure(game: Game, camera: T.PerspectiveCamera, meshes: Occluder[], label: string) {
  const eye = camera.position;
  const { x, z } = game.player;
  const bounds = chemistrySightAt(x, z)!;
  if (chemistryLensBlocked(bounds, eye.x, eye.y, eye.z, 0.12))
    throw Error("Blocked lens · " + label);
  expect(game.solid(eye.x, eye.z, 0.12, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
  expect(eye.y - game.height).toBeLessThan(2.65);
  if (camera.getWorldDirection(new T.Vector3()).y <= -0.66) throw Error("Steep view · " + label);
  if (game.closeCamera) throw Error("Lost shoulder · " + label);
  for (const height of [1.32, 1.67]) {
    const target = new T.Vector3(x, game.height + height, z);
    const screen = target.clone().project(camera);
    if (!screen.toArray().every((v) => Math.abs(v) < 1))
      throw Error("Cropped figure · " + label + " " + JSON.stringify({ height, screen }));
    const segment = new T.Box3().expandByPoint(eye).expandByPoint(target).expandByScalar(1e-6);
    const direction = target.sub(eye);
    const ray = new T.Raycaster(eye, direction.clone().normalize(), 0, direction.length() - 0.016);
    const hit = firstHit(ray, segment, meshes);
    if (hit)
      throw Error("Hidden figure · " + JSON.stringify({ label, eye, height, hit: hit.point }));
  }
}

for (const high of [false, true]) {
  const quality = high ? "high" : "low";
  const stop = rearStops[high ? 1 : 0];
  let world: ReturnType<typeof campusScene> | undefined;
  test(`${quality} · rear planter contact keeps the avatar visible from the stair and at rest`, async () => {
    const { game, scene } = (world ??= campusScene(high));
    const parts = nearby([scene, await model], vicinity(stop));
    for (const aspect of aspects) {
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      let chase = chaseState({ matches: false });
      const frame = (label: string) => {
        follow(game, camera, chase, dt);
        camera.updateMatrixWorld();
        visibleFigure(game, camera, parts, `${label} ${aspect} ${JSON.stringify(game.player)}`);
      };
      locate(game, stop);
      expect(game.player.x).toBeCloseTo(stop.x, 7);
      expect(game.player.z).toBeCloseTo(stop.z, 7);
      expect(game.height).toBeCloseTo(7.872587567506, 7);
      for (let i = 0; i < 30; i++) frame(`recorded stop ${i}`);

      chase = chaseState({ matches: false });
      locate(game, rearStair);
      expect(game.footSupport).toBeDefined();
      frame("stair");
      const last = new T.Vector3();
      const move = (forward: number, sprint: boolean, frames: number) => {
        for (let i = 0; i < frames; i++) {
          last.copy(camera.position);
          game.tick(dt, 0, forward, sprint, false);
          frame(`movement ${forward} ${i}`);
          expect(camera.position.distanceTo(last)).toBeLessThan(0.42);
        }
      };
      move(1, true, 80);
      expect(Math.hypot(game.player.x - stop.x, game.player.z - stop.z)).toBeLessThan(0.08);
      expect(game.speed).toBeLessThan(0.08);
      move(0, false, 30);
      move(-1, false, 80);
      expect(Math.hypot(game.player.x - stop.x, game.player.z - stop.z)).toBeGreaterThan(3);
      expect(
        Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z),
      ).toBeGreaterThan(2.9);
    }
  }, 15000);

  test(`${quality} · east stone turns respond to the drag and open up on retreat`, () => {
    const { game } = (world ??= campusScene(high));
    locate(game, { x: -1062.457425, z: -351.944551, view: -7.8781074, pitch: 0.06 });
    const origin = { ...game.player };
    const camera = new T.PerspectiveCamera(61, aspects[0], 0.19, 2400);
    const chase = chaseState({ matches: false });
    const frame = () => follow(game, camera, chase, dt);
    const direction = new T.Vector3();
    const yaw = () => {
      camera.getWorldDirection(direction);
      return Math.atan2(direction.x, -direction.z);
    };
    frame();
    for (const drag of [-84, 168, -84]) {
      const before = yaw();
      for (let i = 0; i < 6; i++) {
        game.view -= (drag * 0.0075) / 6;
        frame();
      }
      for (let i = 0; i < 120; i++) frame();
      const delta = yaw() - before;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      expect(Math.abs(turn + drag * 0.0075)).toBeLessThan(0.03);
      expect(game.player).toEqual(origin);
    }
    for (let i = 0; i < 110; i++) {
      game.tick(dt, 0, -1, false, false);
      frame();
    }
    expect(game.player.x).toBeGreaterThan(origin.x + 4);
    expect(
      Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z),
    ).toBeGreaterThan(2.9);
  });

  test(`${quality} · nearby chemistry frontage retains normal walking and cockpit views`, () => {
    const { game } = (world ??= campusScene(high));
    locate(game, adjacent);
    expect(chemistrySightAt(game.player.x, game.player.z)).toBeUndefined();
    const camera = new T.PerspectiveCamera(61, aspects[0], 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 40; i++) follow(game, camera, chase, dt);
    expect(
      Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z),
    ).toBeGreaterThan(2.9);
    locate(game, rearDoor);
    game.firstPerson = true;
    follow(game, camera, chase, dt);
    expect(camera.position.x).toBe(game.player.x);
    expect(camera.position.z).toBe(game.player.z);
  });
}
