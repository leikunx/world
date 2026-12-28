import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { isSaveData, type SaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { haiyunRoomAt, haiyunRoomDoorAt } from "../src/pages/home/haiyun-rooms";
import { worldSections } from "../src/pages/home/scenery";

const piano = {
  player: { x: 1083.02, z: -288.18, yaw: -12.21 },
  view: 5.887965326342598,
  pitch: 0.1434999847412109,
};
const firstDining = {
  player: { x: 1068.19, z: -356.16, yaw: -14.14 },
  view: -0.3823228915177346,
  pitch: -0.004999999999999942,
};
const outsideLibrary = {
  player: { x: 1083.89, z: -266.72, yaw: 0 },
  view: 0,
  pitch: 0.025,
};
const groundSave = new Game().snapshot();

function withHaiyun() {
  const context = new Proxy(
    {
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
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
  try {
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Register the gameplay surfaces, furniture, and walls used in the browser.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function saved(game: Game): SaveData {
  const result = JSON.parse(JSON.stringify(game.snapshot()));
  expect(isSaveData(result)).toBe(true);
  return result;
}

function step(game: Game, forward: number, frames: number) {
  for (let i = 0; i < frames; ++i) game.tick(1 / 60, 0, forward, false, false);
}

test("indoor Haiyun ground admits walking V and rejects both motorcycle and launch controls", () => {
  const game = withHaiyun();
  const positions = [
    ["library", { player: { x: 1083.95, z: -272.8, yaw: 0 }, view: 0, pitch: 0.025 }],
    ["library", piano],
    ["library", { player: { x: 1091.6, z: -278.25, yaw: 0 }, view: 0, pitch: 0.025 }],
    ["library", { player: { x: 1091.459, z: -280.26, yaw: -9.42 }, view: 11.438, pitch: 0.12 }],
    ["first-dining", firstDining],
    ["second-dining", { player: { x: 1271, z: -450.26, yaw: 0 }, view: 0, pitch: 0.025 }],
  ] as const;
  for (const [room, pose] of positions) {
    game.restore({ ...groundSave, ...pose, daylight: 2, visited: [0, 2, 11] });
    expect(game.player, room).toEqual(pose.player);
    expect(haiyunRoomAt(game.player.x, game.player.z, game.height)?.id).toBe(room);
    expect(game.walkingOnGround, room).toBe(true);
    const before = saved(game);
    const relocations = game.relocations;
    for (const steering of [false, true]) expect(game.toggleBike(steering), room).toContain("室内");
    expect(game.flightBlockedReason, room).toContain("室内");
    expect(game.toggleFlight(), room).toContain("室内");
    expect(game.biking, room).toBe(false);
    expect(game.flying, room).toBe(false);
    expect(game.relocations, room).toBe(relocations);
    expect(saved(game), room).toEqual(before);

    expect(game.canWalkView, room).toBe(true);
    game.changeView();
    expect(game.roomView, room).toBe(true);
    expect(game.firstPerson, room).toBe(false);
    expect(game.player, room).toEqual(pose.player);
    const eyeView = saved(game);
    expect(eyeView.roomView, room).toBe(true);
    game.restore(eyeView);
    expect(game.roomView, room).toBe(true);
    expect(saved(game), room).toEqual(eyeView);
    game.changeView();
    expect(game.roomView, room).toBe(false);
  }
});

test("valid legacy motorcycle saves reload on foot inside while preserving progress and pose", () => {
  const game = withHaiyun();
  for (const pose of [piano, firstDining, outsideLibrary]) {
    const legacy = {
      ...groundSave,
      ...pose,
      daylight: 2,
      visited: [0, 2, 11],
      biking: true,
      firstPerson: true,
    };
    expect(isSaveData(legacy)).toBe(true);
    game.restore(legacy);
    if (pose === outsideLibrary) {
      expect(game.biking).toBe(true);
      expect(game.firstPerson).toBe(true);
      expect(saved(game)).toEqual(legacy);
    } else {
      expect(game.walkingOnGround).toBe(true);
      expect(game.firstPerson).toBe(false);
      const { biking, firstPerson, ...walkingSave } = legacy;
      expect(saved(game)).toEqual(walkingSave);
    }
  }
});

function expectOutdoorWalkingView(game: Game) {
  const before = saved(game);
  const height = game.height;
  const relocations = game.relocations;
  expect(game.roomView).toBe(false);
  for (const eyeLevel of [true, false]) {
    expect(game.canWalkView).toBe(true);
    game.changeView();
    expect(game.roomView).toBe(eyeLevel);
    expect(game.walkingOnGround).toBe(true);
    expect(game.firstPerson).toBe(false);
    expect(game.player).toEqual(before.player);
    expect(game.height).toBe(height);
    expect(game.relocations).toBe(relocations);
  }
  expect(saved(game)).toEqual(before);
}

test("a rider stops outside the library south door and can enter after dismounting", () => {
  const game = withHaiyun();
  game.restore({ ...groundSave, ...outsideLibrary });
  expect(game.player).toEqual(outsideLibrary.player);
  expectOutdoorWalkingView(game);
  expect(game.dismountHint).toBeUndefined();
  expect(game.toggleBike()).toContain("骑行中");
  const relocations = game.relocations;
  step(game, 1, 150);
  expect(game.player.z).toBeLessThan(outsideLibrary.player.z - 1);
  const entry = haiyunRoomDoorAt(game.player.x, game.player.z, game.height);
  expect(entry?.room.id).toBe("library");
  expect(game.player.z).toBeGreaterThan(entry!.door.z);
  expect(game.biking).toBe(true);
  expect(game.canWalkView).toBe(false);
  expect(game.dismountHint).toContain("请先下车");
  const stopped = { ...game.player };
  step(game, 1, 60);
  expect(game.player).toEqual(stopped);
  expect(game.relocations).toBe(relocations);

  expect(game.toggleBike()).toBe("已收起摩托");
  expect(game.dismountHint).toBeUndefined();
  step(game, 1, 90);
  expect(haiyunRoomAt(game.player.x, game.player.z, game.height)?.id).toBe("library");
  expect(game.toggleBike()).toContain("室内");
  expect(game.relocations).toBe(relocations);
  step(game, -1, 180);
  step(game, 0, 40);
  expect(game.player.z).toBeGreaterThan(entry!.door.z + 1.65);
  expect(haiyunRoomAt(game.player.x, game.player.z, game.height)).toBeUndefined();
  expectOutdoorWalkingView(game);
  expect(game.relocations).toBe(relocations);
  expect(game.toggleBike()).toContain("骑行中");
  expect(game.toggleBike()).toBe("已收起摩托");
  expect(game.flightBlockedReason).toBeUndefined();
  expect(game.toggleFlight()).toContain("启动");
  expect(game.flying).toBe(true);
  expect(game.canWalkView).toBe(false);
});

test("the original classroom room 203 keeps its elevated walking view and flight guard", () => {
  const game = withHaiyun();
  const pose = { x: 1118.7, z: -308.45, yaw: -15.45 };
  game.restore({ ...groundSave, player: pose, view: 3.255465326, walkLevel: 2 });
  expect(game.player).toEqual(pose);
  expect(game.footSupport?.floor).toBe(2);
  expect(game.canWalkView).toBe(true);
  game.changeView();
  expect(game.roomView).toBe(true);
  expect(saved(game).roomView).toBe(true);
  expect(game.toggleBike()).toContain("室外");
  expect(game.toggleFlight()).toContain("室外");
  expect(game.biking).toBe(false);
  expect(game.flying).toBe(false);
});
