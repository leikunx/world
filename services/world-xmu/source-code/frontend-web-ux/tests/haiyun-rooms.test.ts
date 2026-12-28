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
import { worldSections } from "../src/pages/home/scenery";

const doorways = [
  { id: "library", x: 1084, z: -270.5, height: 20.2, run: 3.78 },
  { id: "first-dining", x: 1049.75, z: -340, height: 22.2, run: 2.46 },
  { id: "first-dining", x: 1084.25, z: -340, height: 22.2, run: 2.73 },
  { id: "second-dining", x: 1271, z: -444, height: 20.5, run: 5.5 },
] as const;

test("room footprints follow the circular wing, dining walls and ground level", () => {
  const interior: Array<[number, number, HaiyunRoomId]> = [
    [1083.95, -272.8, "library"],
    [1083.02, -288.18, "library"],
    [1091.02, -280.5, "library"],
    [1084.53, -348.71, "first-dining"],
    [1068.19, -356.16, "first-dining"],
    [1047.32, -351.94, "first-dining"],
    [1271, -450.26, "second-dining"],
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
    [1249, -446],
    [1271, -442.2], // The second hall's portico is outdoors.
  ];
  for (const [x, z] of exterior) expect(haiyunRoomAt(x!, z!)).toBeUndefined();
  const join = Math.PI / 20;
  expect(haiyunRoomAt(1084 + 11.6 * Math.sin(join), -282 + 11.6 * Math.cos(join))?.id).toBe(
    "library",
  );
  expect(haiyunRoomAt(1084, -282 + 11.6)).toBeUndefined();
  for (const { x, z, height, id } of doorways) {
    expect(haiyunRoomAt(x, z, height)?.id).toBe(id);
    expect(haiyunRoomAt(x, z + 0.02, height)).toBeUndefined();
    expect(haiyunRoomAt(x, z - 0.02, height + 4)).toBeUndefined();
    expect(haiyunRoomAt(x, z - 0.02, height - 2)).toBeUndefined();
  }
});

test("dismount approach follows real door lanes and reaches the lower portico steps", () => {
  for (const { id, x, z, height } of doorways) {
    const match = haiyunRoomDoorAt(x, z + 1.15, height);
    expect(match?.room.id).toBe(id);
    expect(match?.door).toMatchObject({ x, z });
    expect(haiyunRoomDoorAt(x + match!.door.halfWidth + 0.01, z + 1.15, height)).toBeUndefined();
    expect(haiyunRoomDoorAt(x, z - 0.04, height)).toBeUndefined();
    expect(haiyunRoomDoorAt(x, z + 1.15, height + 4)).toBeUndefined();
    expect(haiyunRoomDoorAt(x, z + 6, height)).toBeUndefined();
  }
  expect(haiyunRoomDoorAt(1271, -440.35, 20.5)?.room.id).toBe("second-dining");
  expect(haiyunRoomDoorAt(1084, -266.72, 20.02)).toBeUndefined();
  expect(haiyunRoomDoorAt(1067, -341.7, 22.2)).toBeUndefined();
});

function district(high: boolean) {
  const game = new Game();
  const scene = new T.Scene();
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
  try {
    for (const _ of worldSections(scene, game, high, new T.CanvasTexture(canvas))) {
      // Use the ordinary scene collision for the doorways and reading room.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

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

function followDoor(game: Game, { x, z, run, id }: (typeof doorways)[number]) {
  restore(game, x, z + run, 0);
  const relocations = game.relocations;
  expect(haiyunRoomAt(game.player.x, game.player.z, game.height)).toBeUndefined();
  const walk = (view: number, target: number) => {
    game.view = view;
    const north = view === 0;
    const transitions: string[] = [];
    for (let frame = 0; frame < 340; frame++) {
      game.tick(1 / 60, 0, 1, false, false);
      expect(Math.abs(game.player.x - x)).toBeLessThan(0.12);
      const room = haiyunRoomAt(game.player.x, game.player.z, game.height);
      const state =
        room?.id ??
        (haiyunRoomDoorAt(game.player.x, game.player.z, game.height) ? "door" : "outside");
      if (state !== transitions.at(-1)) transitions.push(state);
      if (north ? game.player.z <= target : game.player.z >= target) return transitions;
    }
    throw new Error(`Stopped at ${game.player.z} on the ${id} doorway at ${x}, ${z}`);
  };
  expect(walk(0, z - 1.25)).toEqual(["outside", "door", id]);
  expect(walk(Math.PI, z + run)).toEqual([id, "door", "outside"]);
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
    const { game, scene } = district(high);
    for (const doorway of doorways) followDoor(game, doorway);
    displayLooks(game, scene);
  });
}
