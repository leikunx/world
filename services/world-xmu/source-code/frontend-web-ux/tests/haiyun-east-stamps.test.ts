import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { simingSites } from "../../backend-service/social-server";
import { around, byKey } from "../../backend-service/social-sites";
import { Game, type Point } from "../src/pages/home/game";
import {
  haiyunEastStampApproach,
  haiyunEastStampAt,
  haiyunEastStampCeiling,
  haiyunEastStampPorch,
  isHaiyunEastStamp,
} from "../src/pages/home/haiyun-east-stamps";
import { haiyunEastStops } from "../src/pages/home/haiyun-east-stops";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";
import { worldSections } from "../src/pages/home/scenery";

const outside = [
  { x: 1176.47, z: 304.78 }, // E01 rear window
  { x: 1185.04, z: 351.79 }, // E02 rear window
  { x: 1156.18, z: 384.09 }, // E06 rear window
  { x: 1147.27, z: 390.33 }, // failed shortcut to E07/E08
  { x: 1146.7, z: 398.6 }, // old E07 pin inside E06
  { x: 1160.5, z: 399.1 }, // old E08 pin inside E06
  { x: 1146.71, z: 402.34 }, // E07's north window
  { x: 1160.24, z: 401.04 }, // E08's north window
  { x: 1156.09, z: 426.5 }, // between the two long façades
  { x: 1332.65, z: 409.92 }, // E13 rear window
  { x: 1308.73, z: 492.57 }, // road before flight
  { x: 1296.31, z: 513.98 }, // E34 northern wall
];

function atPorch(key: string, u: number, v: number) {
  const { x, z, sin, cos } = haiyunEastStampPorch(key)!;
  return { x: x + u * cos + v * sin, z: z - u * sin + v * cos };
}

function matchingPorches({ x, z }: Point) {
  return haiyunEastStops
    .filter(({ key }) => haiyunEastStampApproach(key, x, z))
    .map(({ key }) => key);
}

test("the 19 existing district keys use only their modeled exterior steps and approach", () => {
  const numbers = [...Array.from({ length: 15 }, (_, index) => index + 1), 31, 32, 33, 34];
  expect(haiyunEastStops.map<string>(({ key }) => key)).toEqual(
    numbers.map((number) => `seaside-E${String(number).padStart(2, "0")}`),
  );
  for (const { key, walk, door, front, top } of haiyunEastStops) {
    expect(isHaiyunEastStamp(key)).toBe(true);
    const { start, end, halfWidth } = haiyunEastStampPorch(key)!;
    expect(haiyunEastStampCeiling(key)).toBeCloseTo(top + 0.35, 5);
    for (const point of [walk, atPorch(key, 0, front - 0.1), atPorch(key, 0, end - 0.001)]) {
      expect(matchingPorches(point), key).toEqual([key]);
    }
    for (const point of [
      door,
      atPorch(key, 0, start - 0.1),
      atPorch(key, halfWidth + 0.1, front),
      atPorch(key, 0, end + 0.1),
    ]) {
      expect(matchingPorches(point), key).toEqual([]);
    }
  }
  for (const point of outside) {
    expect(matchingPorches(point), JSON.stringify(point)).toEqual([]);
  }
  for (const key of ["seaside-E16", "seaside-E30", "seaside-E35", "osm-46278", "osm-46279"]) {
    expect(isHaiyunEastStamp(key)).toBe(false);
    expect(haiyunEastStampPorch(key)).toBeUndefined();
  }
});

function campus(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (value, key) => Reflect.get(value, key) ?? (() => {}) },
  );
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const game = new Game();
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the same stair surfaces and solid façades used by the scene.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

for (const high of [false, true]) {
  test(`each stamp frame follows a walkable exterior flight · high=${high}`, () => {
    const game = campus(high);
    for (const { key, walk, door, front, yaw } of haiyunEastStops) {
      const { start, end, halfWidth } = haiyunEastStampPorch(key)!;
      for (const u of [-halfWidth, 0, halfWidth]) {
        for (const v of [start, front, end]) {
          const { x, z } = atPorch(key, u, v);
          expect(game.solid(x, z, 0.34), key).toBe(false);
        }
      }
      expect(game.solid(door.x, door.z, 0.34), key).toBe(true);
      expect(game.walkTo(walk, -yaw), key).toBe(true);
      expect(game.player, key).toMatchObject(walk);
      expect(haiyunEastStampAt(game), key).toBe(key);
      game.biking = true;
      expect(haiyunEastStampAt(game), key).toBeUndefined();
      game.biking = false;
      const relocations = game.relocations;
      for (let i = 0; i < 240 && !game.footSupport; i++) game.tick(1 / 60, 0, 1, false, false);
      const support = game.footSupport;
      expect(support?.floor, key).toBe(0);
      expect(
        haiyunEastStampAt({
          subject: game.subject,
          walkingOnGround: true,
          underground: false,
          footSupport: { ...support!, floor: 1 },
        }),
        key,
      ).toBeUndefined();
      expect(game.height, key).toBeLessThan(haiyunEastStampCeiling(key)!);
      expect(haiyunEastStampAt(game), key).toBe(key);
      expect(game.relocations, key).toBe(relocations);
    }
  });
}

test("cached neighborhoods and the claim endpoint agree on the current on-foot stamp", () => {
  const cached = haiyunEastStops.map(({ key }) => byKey.get(key)!);
  const game = new Game();
  for (const { key, walk, top } of haiyunEastStops) {
    game.player = { ...walk, yaw: 0 };
    const site = byKey.get(key)!;
    expect(site.walkX, key).toBeCloseTo(walk.x, 3);
    expect(site.walkZ, key).toBeCloseTo(walk.z, 3);
    const variant = {
      ...game.player,
      y: top,
      speed: 0,
      avatar: "lanyu",
      skin: 0,
      electric: false,
    } as const;
    const point = { ...variant, mode: "foot" } as const;
    const current = passportCandidates(game, cached);
    expect(
      current.sites.map(({ key }) => key),
      key,
    ).toEqual([key]);
    expect(current.preferred, key).toBe(site);
    expect(passportArrivalSite(key, current.sites), key).toBe(site);
    const eligible = cached.filter(({ key }) => simingSites.near(key, point));
    expect(
      eligible.map(({ key }) => key),
      key,
    ).toEqual([key]);
    expect(simingSites.near(key, { ...point, y: top + 1 }), key).toBe(false);
    expect(simingSites.near(key, { ...point, mode: "bike" }), key).toBe(false);
  }
  for (const { x, z } of outside) {
    game.player = { x, z, yaw: 0 };
    const current = passportCandidates(game, cached, "seaside-E07");
    expect(current.sites).toEqual([]);
    expect(current.preferred).toBeUndefined();
    expect(passportArrivalSite("seaside-E07", current.sites)).toBeUndefined();
    expect(around({ x, z, y: game.height }).some(({ site }) => cached.includes(site))).toBe(false);
  }
});
