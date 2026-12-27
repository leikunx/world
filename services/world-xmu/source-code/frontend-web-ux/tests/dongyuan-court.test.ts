import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { directoryPlaces, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import {
  dongyuanCourt,
  dongyuanCourtPlace,
  dongyuanLocal,
  dongyuanPoint,
} from "../src/pages/home/dongyuan-court";
import { distance, Game, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;

test("the Dongyuan meeting label resolves to the paved run-off by its net", () => {
  for (const query of dongyuanCourt.aliases) {
    const place = searchPlaces(query, "运动")[0];
    expect(place).toEqual(dongyuanCourtPlace);
    expect(walkTarget(place!)).toMatchObject(dongyuanCourt.meeting);
  }
});

function district(high: boolean) {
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
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Drain every collision section between the two starting buildings and the court.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function follow(game: Game, from: Point, to: Point) {
  const yaw = Math.atan2(to.x - from.x, from.z - to.z);
  game.player = { ...from, yaw };
  game.view = yaw;
  game.speed = 0;
  game.manualView = 0;
  const guide = new WalkingGuide(game, to, true);
  for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  const planned = guide.remaining!;
  guide.toggleFollow();
  let entryV: number | undefined;
  for (let i = 0; i < 6400 && guide.following && distance(game.player, to) > 0.21; i++) {
    const input = guide.steer(0, 1, dt, true);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    if (i % 3 === 0) guide.update();
    const { x, z } = game.player;
    if (!game.walkingOnGround || game.solid(x, z, 0.338)) {
      throw new Error(`Invalid ground contact at ${x}, ${z}`);
    }
    if (entryV === undefined && distance(game.player, to) < 4) {
      entryV = dongyuanLocal(game.player).v;
    }
  }
  for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.25);
  expect(game.relocations).toBe(0);
  guide.dispose();
  return { planned, entryV };
}

for (const high of [false, true]) {
  test(`both buildings reach the same Dongyuan tennis court and leave around the net · ${high ? "high" : "low"}`, () => {
    const game = district(high);
    const { center, meeting, players, halfWidth, halfLength, netHalfWidth } = dongyuanCourt;
    const [north, south] = players;
    expect(walkTarget(dongyuanCourtPlace)).toMatchObject(meeting);
    expect(game.solid(meeting.x, meeting.z, 0.72)).toBe(false);
    expect(game.solid(center.x, center.z, 0.34, 0.92)).toBe(true);
    expect(game.solid(center.x, center.z, 0.34, 1.18)).toBe(false);
    expect(walkClear(game, north, south)).toBe(false);
    const outsidePost = dongyuanPoint(netHalfWidth + 0.9, 0);
    expect(game.solid(outsidePost.x, outsidePost.z, 0.34)).toBe(false);
    for (const position of players) {
      const { u, v } = dongyuanLocal(position);
      expect(Math.abs(u)).toBeLessThan(halfWidth);
      expect(Math.abs(v)).toBeLessThan(halfLength);
      expect(walkClear(game, meeting, position)).toBe(true);
      follow(game, meeting, position);
      follow(game, position, meeting);
    }
    for (const [from, to] of [
      [north, south],
      [south, north],
    ] as const) {
      expect(follow(game, from, to).planned).toBeGreaterThan(distance(from, to) + 5);
    }
    for (const [key, side] of [
      ["b393354", -1],
      ["b389893", 1],
    ] as const) {
      const origin = walkTarget(directoryPlaces.find((place) => place.key === key)!);
      expect(follow(game, origin, meeting).entryV! * side).toBeGreaterThan(0.6);
      follow(game, meeting, origin);
    }
  });
}
