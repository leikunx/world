import { expect, test } from "bun:test";
import * as T from "three";
import { follow, chaseState } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import {
  haiyunLibraryLook,
  haiyunRoomAt,
  haiyunRoomDoorAt,
  type HaiyunRoomId,
} from "../src/pages/home/haiyun-rooms";
import { campusScene } from "./campus-fixture";

// Across follows the doorway, depth points outside. Only 099 faces way 479151598.
function frame(x: number, z: number, dx = 1, dz = 0) {
  return {
    x,
    z,
    inward: Math.atan2(dz, dx),
    at: (across: number, depth: number): [number, number] => [
      x + across * dx - depth * dz,
      z + across * dz + depth * dx,
    ],
    across: (px: number, pz: number) => (px - x) * dx + (pz - z) * dz,
    depth: (px: number, pz: number) => (pz - z) * dx - (px - x) * dz,
  };
}
const kerb = new T.Vector2(-146.6, 86.3).normalize();
const hall = frame(1271, -456, kerb.x, kerb.y);
const secondDoor = frame(...hall.at(0, 12), kerb.x, kerb.y);
const doorways = [
  { id: "library", door: frame(1084, -270.5), height: 20.2, run: 3.78 },
  { id: "first-dining", door: frame(1049.75, -340), height: 22.2, run: 2.46 },
  { id: "first-dining", door: frame(1084.25, -340), height: 22.2, run: 2.73 },
  { id: "second-dining", door: secondDoor, height: 20.5, run: 5.5 },
] as const;

test("room footprints follow the circular wing, dining walls and ground level", () => {
  const interior: Array<[number, number, HaiyunRoomId]> = [
    [1083.95, -272.8, "library"],
    [1083.02, -288.18, "library"],
    [1091.02, -280.5, "library"],
    [1084.53, -348.71, "first-dining"],
    [1068.19, -356.16, "first-dining"],
    [1047.32, -351.94, "first-dining"],
    [...hall.at(0, 5.74), "second-dining"],
  ];
  for (const [x, z, id] of interior) expect(haiyunRoomAt(x, z)?.id).toBe(id);
  const exterior = [
    [1083.89, -266.72], // Library sign and approach.
    [1076, -273.4], // Outside two of the library's curved façade bays.
    [1096, -282],
    [1118.7, -308.45], // Room 203 uses its own floor and camera rules.
    [1082.55, -333.33],
    [1049.7, -337.68],
    [1067, -342.6], // Forecourt in front of the concave wall.
    [1081.1, -341.91], // Beside the modeled side entry passage.
    hall.at(-22, 10),
    hall.at(0, 13.8), // The second hall's portico is outdoors.
  ];
  for (const [x, z] of exterior) expect(haiyunRoomAt(x!, z!)).toBeUndefined();
  const join = Math.PI / 20;
  expect(haiyunRoomAt(1084 + 11.6 * Math.sin(join), -282 + 11.6 * Math.cos(join))?.id).toBe(
    "library",
  );
  expect(haiyunRoomAt(1084, -282 + 11.6)).toBeUndefined();
  for (const { door, height, id } of doorways) {
    expect(haiyunRoomAt(door.x, door.z, height)?.id).toBe(id);
    expect(haiyunRoomAt(...door.at(0, 0.02), height)).toBeUndefined();
    expect(haiyunRoomAt(...door.at(0, -0.02), height + 4)).toBeUndefined();
    expect(haiyunRoomAt(...door.at(0, -0.02), height - 2)).toBeUndefined();
  }
});

test("dismount approach follows real door lanes and reaches the lower portico steps", () => {
  for (const { id, door, height } of doorways) {
    const match = haiyunRoomDoorAt(...door.at(0, 1.15), height);
    expect(match?.room.id).toBe(id);
    expect(match?.door).toMatchObject({ x: door.x, z: door.z });
    const outside = door.at(match!.door.halfWidth + 0.01, 1.15);
    expect(haiyunRoomDoorAt(...outside, height)).toBeUndefined();
    expect(haiyunRoomDoorAt(...door.at(0, -0.04), height)).toBeUndefined();
    expect(haiyunRoomDoorAt(...door.at(0, 1.15), height + 4)).toBeUndefined();
    expect(haiyunRoomDoorAt(...door.at(0, 6), height)).toBeUndefined();
  }
  expect(haiyunRoomDoorAt(...secondDoor.at(0, 3.65), 20.5)?.room.id).toBe("second-dining");
  expect(haiyunRoomDoorAt(1084, -266.72, 20.02)).toBeUndefined();
  expect(haiyunRoomDoorAt(1067, -341.7, 22.2)).toBeUndefined();
});

function restore(game: Game, x: number, z: number, view: number) {
  game.restore({
    ...game.snapshot(),
    player: { x, z, yaw: view },
    view,
    pitch: 0.0735,
    roomView: undefined,
  });
  game.manualView = 100;
}

function followDoor(game: Game, { door, run, id }: (typeof doorways)[number]) {
  restore(game, ...door.at(0, run), door.inward);
  const relocations = game.relocations;
  expect(haiyunRoomAt(game.player.x, game.player.z, game.height)).toBeUndefined();
  const walk = (entering: boolean, target: number) => {
    game.view = entering ? door.inward : door.inward + Math.PI;
    const transitions: string[] = [];
    for (let frame = 0; frame < 340; frame++) {
      game.tick(1 / 60, 0, 1, false, false);
      expect(Math.abs(door.across(game.player.x, game.player.z))).toBeLessThan(0.12);
      const room = haiyunRoomAt(game.player.x, game.player.z, game.height);
      const state =
        room?.id ??
        (haiyunRoomDoorAt(game.player.x, game.player.z, game.height) ? "door" : "outside");
      if (state !== transitions.at(-1)) transitions.push(state);
      const depth = door.depth(game.player.x, game.player.z);
      if (entering ? depth <= target : depth >= target) return transitions;
    }
    throw new Error(`Stopped at ${game.player.x}, ${game.player.z} on the ${id} doorway`);
  };
  expect(walk(true, -1.25)).toEqual(["outside", "door", id]);
  expect(walk(false, run)).toEqual([id, "door", "outside"]);
  expect(game.relocations).toBe(relocations);
}

function displayLooks(game: Game, scene: T.Scene) {
  const room = scene.children.find(
    (obj): obj is T.LOD =>
      obj instanceof T.LOD && obj.position.x === 1084 && obj.position.z === -282,
  );
  expect(room).toBeDefined();
  const views = [
    {
      x: 1083.02,
      z: -288.18,
      view: 5.887965326,
      id: "bears",
      height: 0.855,
      targets: [
        [1082.899, -289.36],
        [1083.201, -289.36],
      ],
    },
    {
      x: 1091.02,
      z: -280.5,
      view: 11.437965326,
      id: "shelf",
      height: 1.46,
      targets: [[1090.59, -280.845]],
    },
  ] as const;
  for (const pose of views) {
    restore(game, pose.x, pose.z, pose.view);
    const { x, z } = game.player;
    const aim = haiyunLibraryLook(x, z, game.height, pose.view);
    expect(aim?.id).toBe(pose.id);
    expect(haiyunLibraryLook(x, z, game.height, pose.view + Math.PI)).toBeUndefined();
    expect(haiyunLibraryLook(x, z, game.height + 4, pose.view)).toBeUndefined();
    for (const aspect of [848 / 500, 390 / 844]) {
      game.roomView = true;
      game.view = aim!.view;
      game.pitch = aim!.pitch;
      const camera = new T.PerspectiveCamera(61, aspect, 0.19, 2400);
      follow(game, camera, chaseState({ matches: false }), 1 / 60);
      camera.updateMatrixWorld();
      expect(camera.position.x).toBeCloseTo(x, 7);
      expect(camera.position.z).toBeCloseTo(z, 7);
      expect(game.closeCamera).toBe(true);
      for (const [tx, tz] of pose.targets) {
        const target = new T.Vector3(tx, room!.position.y + pose.height, tz);
        const screen = target.clone().project(camera);
        expect(screen.toArray().every((value) => Math.abs(value) < 1)).toBe(true);
        const ray = target.sub(camera.position);
        const view = new T.Raycaster(
          camera.position,
          ray.clone().normalize(),
          0,
          ray.length() - 0.14,
        );
        expect(view.intersectObject(room!.levels[0]!.object)).toHaveLength(0);
      }
    }
  }
}

for (const high of [false, true]) {
  test(`${high ? "high" : "low"} · walk four doorways and frame the nearby library displays`, () => {
    const { game, scene } = campusScene(high);
    for (const doorway of doorways) followDoor(game, doorway);
    displayLooks(game, scene);
  });
}
