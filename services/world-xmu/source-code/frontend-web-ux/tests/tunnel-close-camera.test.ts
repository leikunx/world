import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { characters, required, seriesOf, type Character } from "../../backend-service/characters";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { boreRadius } from "../src/pages/home/mural-space";
import { tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";
import { furongWaterRestSeat } from "../src/pages/home/tunnel-bench-plan";

const dt = 1 / 60;
const aspects = [960 / 568, 390 / 844];
const x = 298.05;
const offset = -147.68 - tunnelZ(x);
const reportedYaw = 1.0887234562969883;
const c = Math.cos(tunnelYaw);

async function bounds(name: Character | "egret") {
  const file = new URL(`../public/assets/${name}.glb`, import.meta.url);
  const { scene: rig, animations } = await new GLTFLoader()
    .register(() => ({ name: "mock-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const pose = new T.AnimationMixer(rig);
  const envelope = new T.Box3();
  for (const clip of animations.filter(({ name }) =>
    ["Idle", "Walk", "Run", "Sprint"].includes(name),
  )) {
    const action = pose.clipAction(clip).play();
    for (const time of [0, 0.19, 0.37, 0.51, 0.69, 0.87]) {
      action.time = time * clip.duration;
      pose.update(0);
      rig.updateWorldMatrix(true, true);
      envelope.union(new T.Box3().setFromObject(rig, true));
    }
    action.stop();
  }
  expect(envelope.isEmpty()).toBe(false);
  return envelope;
}

function checkLens(camera: T.PerspectiveCamera) {
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      const corner = new T.Vector3(u, v, -1).unproject(camera);
      const height = corner.y - tunnelFloor;
      expect(height).toBeGreaterThan(0);
      expect(height).toBeLessThan(4.71);
      expect(Math.abs(corner.z - tunnelZ(corner.x)) * c).toBeLessThan(boreRadius(height));
    }
  }
}

function checkRig(game: Game, camera: T.PerspectiveCamera, envelope: T.Box3) {
  if (game.closeCamera) return;
  const { x, z, yaw } = game.player;
  const direction = camera.getWorldDirection(new T.Vector3());
  const { min, max } = envelope;
  const axis = new T.Vector3(0, 1, 0);
  for (const u of [min.x, max.x]) {
    for (const v of [min.y, max.y]) {
      for (const w of [min.z, max.z]) {
        const point = new T.Vector3(u, v, w)
          .applyAxisAngle(axis, Math.PI - yaw)
          .add(new T.Vector3(x, game.height + 0.016, z));
        expect(point.sub(camera.position).dot(direction)).toBeGreaterThan(camera.near);
      }
    }
  }
}

function savedPose(character: Character, outfit: number, side: number) {
  const game = new Game();
  const view = side > 0 ? reportedYaw : Math.PI - reportedYaw;
  const player = { x, z: tunnelZ(x) + side * offset, yaw: -14.99 };
  game.restore({
    ...game.snapshot(),
    player,
    view,
    pitch: 0.02,
    character,
    outfit,
    experiences: [...required[seriesOf[character]]],
  });
  expect(game.player).toEqual(player);
  expect(game.character).toBe(character);
  expect(game.underground).toBe(true);
  game.manualView = 100;
  return game;
}

for (const name of [...(Object.keys(characters) as Character[]), "egret"] as const) {
  test(`${name} stays clear through both wall turns and returns as a complete rig`, async () => {
    const envelope = await bounds(name);
    for (const aspect of aspects) {
      for (const side of [-1, 1]) {
        const game = savedPose(name === "egret" ? "lanyu" : name, name === "egret" ? 3 : 0, side);
        const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
        const chase = chaseState({ matches: false });
        const frame = () => {
          const before = game.snapshot();
          const relocation = game.relocations;
          follow(game, camera, chase, dt);
          camera.updateMatrixWorld();
          expect(game.snapshot()).toEqual(before);
          expect(game.relocations).toBe(relocation);
          checkLens(camera);
          checkRig(game, camera, envelope);
        };
        frame();
        expect(game.closeCamera).toBe(true);
        const start = game.view;
        const previous = camera.position.clone();
        let open = 0;
        for (let i = 1; i <= 180; i++) {
          game.view = start + (side * (2 * Math.PI * i)) / 180;
          game.pitch = 0.02 + 0.25 * Math.sin(i / 14);
          frame();
          expect(camera.position.distanceTo(previous)).toBeLessThan(0.62);
          previous.copy(camera.position);
          open += Number(!game.closeCamera);
        }
        expect(open).toBeGreaterThan(35);
        expect(open).toBeLessThan(160);
        game.view = (side > 0 ? 0 : Math.PI) - tunnelYaw;
        game.pitch = 0.02;
        const relocation = game.relocations;
        for (let step = 0; step < 65; step++) {
          game.tick(dt, 0, 1, false, false);
          frame();
        }
        expect(Math.abs(game.player.z - tunnelZ(game.player.x))).toBeLessThan(1.1);
        expect(game.closeCamera).toBe(false);
        for (let step = 0; step < 75; step++) {
          game.tick(dt, 0, -1, false, false);
          frame();
        }
        expect(side * (game.player.z - tunnelZ(game.player.x))).toBeGreaterThan(3.4);
        expect(game.closeCamera).toBe(true);
        expect(game.relocations).toBe(relocation);
      }
    }
  });
}

test("the R15 water rest bench keeps its seated framing and releases to the walking camera", () => {
  const seat = furongWaterRestSeat;
  for (const aspect of aspects) {
    const game = new Game();
    const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    expect(game.walkTo(seat.approach, seat.yaw)).toBe(true);
    game.occupy({ ...seat, yaw: -seat.yaw }, seat.yaw, 0.06);
    for (let i = 0; i < 40; i++) follow(game, camera, chase, dt, seat);
    camera.updateMatrixWorld();
    checkLens(camera);
    expect(game.seated).toBe(true);
    expect(game.closeCamera).toBe(false);
    expect(Math.hypot(camera.position.x - seat.x, camera.position.z - seat.z)).toBeGreaterThan(1.1);
    const bottle = new T.Vector3(seat.x, seat.seatY + 0.74, seat.z).project(camera);
    expect(Math.max(Math.abs(bottle.x), Math.abs(bottle.y), Math.abs(bottle.z))).toBeLessThan(1);
    game.standUp();
    follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    checkLens(camera);
    expect(game.player.x).toBe(seat.approach.x);
    expect(game.player.z).toBe(seat.approach.z);
    expect(game.seated).toBe(false);
  }
});
