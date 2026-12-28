import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { teachingGate } from "../src/pages/home/east-plan";
import { Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { createHaiyunClassWalk } from "../src/pages/home/haiyun-class-walk";
import {
  createHaiyun202Seating,
  haiyun202Doors,
  haiyun202Seats,
} from "../src/pages/home/haiyun-classroom-seating";
import { along, haiyun } from "../src/pages/home/public-places";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const station = { x: 974.53, z: 460.88 };

function loadWorld(high: boolean) {
  const game = new Game();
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
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the ordinary terrain, walls, stairs and room surfaces together.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function classPoint(u: number, v: number) {
  const [x, z] = along(haiyun, u, v);
  return { x, z };
}

const stationToHall = [
  gatePoint(teachingGate, 0, 23),
  gatePoint(teachingGate, 0, 11),
  gatePoint(teachingGate, 1.75, 5.6),
  { x: 952, z: 474 },
  { x: 946, z: 468 },
  { x: 940, z: 464 },
  { x: 936, z: 462 },
  { x: 924, z: 458 },
  { x: 909, z: 455.5 },
  classPoint(0, haiyun.approach),
];

function driver(high: boolean) {
  const game = loadWorld(high);
  const challenge = createHaiyunClassWalk(game);
  const dt = high ? 1 / 60 : 1 / 30;
  const gap = ({ x, z }: Point) => Math.hypot(game.player.x - x, game.player.z - z);

  function move(to: Point) {
    for (let i = 0; i * dt < 20 && gap(to) > 0.06; i++) {
      game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
      game.tick(dt, 0, Math.min(1, gap(to) * 3), false, false);
      challenge.update();
    }
    expect(gap(to), JSON.stringify(to)).toBeLessThan(0.061);
  }

  function follow(to: WalkTarget) {
    const guide = new WalkingGuide(game, to, true);
    try {
      for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      for (let i = 0; i * dt < 30 && guide.following && gap(to) > 0.25; i++) {
        const stick = guide.steer(0, 1, dt, false);
        game.tick(dt, stick?.x ?? 0, stick?.y ?? 1, false, false);
        challenge.update();
        guide.update();
      }
      expect(gap(to), to.name).toBeLessThan(0.27);
      expect(game.footSupport?.floor).toBe(to.floor);
    } finally {
      guide.dispose();
    }
  }
  return { game, challenge, move, follow };
}

for (const [kind, high] of [
  ["window", false],
  ["aisle", true],
] as const) {
  test(`station to teaching hall, 202 ${kind} seat and the other door (${high ? "high" : "low"})`, () => {
    const { game, challenge, move, follow } = driver(high);
    const seating = createHaiyun202Seating(game);
    expect(game.walkTo(station, 0)).toBe(true);
    expect(challenge.start()).toBe(true);
    const relocations = game.relocations;

    for (const point of stationToHall) move(point);
    expect(challenge.phase).toBe("teaching");
    move(classPoint(0, -2));
    expect(challenge.phase).toBe("room");
    move(classPoint(0, -11.3));
    move(haiyun202Doors.stairs.outside);
    move(haiyun202Doors.stairs.inside);
    expect(challenge.phase).toBe("seat");
    expect(challenge.entryDoor).toBe("stairs");
    expect(challenge.confirmSeat(kind)).toBe(false);

    if (kind === "aisle") {
      // Walk back from the gallery and leave through the stairs this time.
      follow(haiyun202Doors.gallery.inside);
      move(haiyun202Doors.gallery.outside);
      expect(challenge.phase).toBe("room");
      move(haiyun202Doors.gallery.inside);
      expect(challenge.entryDoor).toBe("gallery");
    }

    follow(haiyun202Seats[kind].approach);
    expect(seating.enter(kind)).toBe(true);
    expect(challenge.confirmSeat(kind)).toBe(true);
    challenge.update();
    expect(challenge.phase).toBe("exit");
    expect(seating.leave()).toBe(true);
    challenge.update();
    expect(challenge.phase).toBe("exit");
    if (kind === "window") {
      follow(haiyun202Doors.stairs.inside);
      move(haiyun202Doors.stairs.outside);
      expect(challenge.phase).toBe("exit");
      expect(challenge.exitDoor).toBeUndefined();
      move(haiyun202Doors.stairs.inside);
    }
    const door = kind === "window" ? "gallery" : "stairs";
    follow(haiyun202Doors[door].inside);
    move(haiyun202Doors[door].outside);
    expect(challenge.phase).toBe("complete");
    expect(challenge.seat).toBe(kind);
    expect(challenge.exitDoor).toBe(door);
    expect(game.relocations).toBe(relocations + 1);
  });
}

test("the station asks for an explicit start and the challenge rejects relocation and riding", () => {
  const { game, challenge } = driver(false);
  expect(challenge.start()).toBe(false);
  expect(game.walkTo(station, 0)).toBe(true);
  challenge.update();
  expect(challenge.phase).toBe("idle");
  expect(challenge.start()).toBe(true);
  expect(game.walkTo(gatePoint(teachingGate, 0, -1), 0)).toBe(true);
  challenge.update();
  expect(challenge.phase).toBe("cancelled");
  expect(challenge.reason).toBe("relocated");
  expect(game.walkTo(station, 0)).toBe(true);
  expect(challenge.start()).toBe(true);
  game.toggleBike();
  expect(game.biking).toBe(true);
  challenge.update();
  expect(challenge.phase).toBe("cancelled");
  expect(challenge.reason).toBe("vehicle");
  expect(game.walkTo(station, 0)).toBe(true);
  expect(challenge.start()).toBe(true);
  game.toggleFlight();
  expect(game.flying).toBe(true);
  challenge.update();
  expect(challenge.phase).toBe("cancelled");
  expect(challenge.reason).toBe("vehicle");
});
