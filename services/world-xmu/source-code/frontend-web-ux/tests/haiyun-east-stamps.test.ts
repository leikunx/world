import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { simingSites } from "../../backend-service/social-server";
import { around, byKey } from "../../backend-service/social-sites";
import { table } from "../../backend-service/social-table";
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

const districtKeys = Array.from(
  { length: 39 },
  (_, index) => `seaside-E${String(index + 1).padStart(2, "0")}`,
);

const reportedDoors = [
  { id: "E24", wrong: "E22", far: { x: 1170.23, z: 545.92 }, tread: { x: 1168.42, z: 543.25 } },
  { id: "E20", wrong: "E24", far: { x: 1155.05, z: 535.63 }, tread: { x: 1152.26, z: 533.25 } },
  { id: "E25", wrong: "E26", far: { x: 1148.34, z: 570.59 }, tread: { x: 1146.76, z: 568.23 } },
  { id: "E23", wrong: "E26", far: { x: 1159.34, z: 558.09 }, tread: { x: 1157.48, z: 555.55 } },
  { id: "E17", wrong: "E21", far: { x: 1164.88, z: 515.23 }, tread: { x: 1166.91, z: 512.47 } },
  { id: "E16", wrong: "E21", far: { x: 1154.4, z: 513.79 }, tread: { x: 1152.8, z: 511.61 } },
  { id: "E26", wrong: "E28", far: { x: 1165.72, z: 575.3 }, tread: { x: 1164.08, z: 572.23 } },
] as const;
const gapEntry = { x: 1148.78, z: 567.47 };
const adjacentCorner = { x: 1147.7716, z: 568.7866 };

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
  gapEntry,
  adjacentCorner,
  { x: 1153.89, z: 561.07 }, // E25 to E23 gap beyond the steps
  { x: 1151.18, z: 572.85 }, // neighboring wall after backing away from E25
  { x: 1158.04, z: 528.77 }, // corner on the way out of the E20 alley
  { x: 1292.98, z: 622.92 }, // court observation B, formerly E39
  { x: 1286.02, z: 635.9 }, // court observation C, formerly E39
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

test("all 39 district keys use only their modeled exterior steps and approach", () => {
  expect(haiyunEastStops.map<string>(({ key }) => key).sort()).toEqual(districtKeys);
  for (const { key, walk, door, front, top, yaw } of haiyunEastStops) {
    expect(isHaiyunEastStamp(key)).toBe(true);
    const { start, end, halfWidth } = haiyunEastStampPorch(key)!;
    expect(haiyunEastStampCeiling(key)).toBeCloseTo(top + 0.35, 5);
    const sin = Math.sin(yaw) * 0.399;
    const cos = Math.cos(yaw) * 0.399;
    for (const point of [
      walk,
      { x: walk.x + cos, z: walk.z - sin },
      { x: walk.x - cos, z: walk.z + sin },
      { x: walk.x + sin, z: walk.z + cos },
      atPorch(key, 0, front - 0.1),
      atPorch(key, 0, end - 0.001),
    ]) {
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
  for (const key of ["seaside-E00", "seaside-E40", "osm-46278", "osm-46279"]) {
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
        for (const v of [start, front, (front + end) / 2, end]) {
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
    expect(game.solid(adjacentCorner.x, adjacentCorner.z, 0.34)).toBe(true);
    for (const { id, tread } of reportedDoors) {
      game.player = { ...tread, yaw: 0 };
      expect(game.solid(tread.x, tread.z, 0.34), id).toBe(false);
      expect(game.footSupport?.floor, id).toBe(0);
      expect(haiyunEastStampAt(game), id).toBe(`seaside-${id}`);
      expect(simingSites.near(`seaside-${id}`, footPoint(game)), id).toBe(true);
    }
  });
}

function footPoint(game: Game, y = game.height) {
  return {
    ...game.player,
    y,
    speed: 0,
    avatar: "lanyu",
    skin: 0,
    electric: false,
    mode: "foot",
  } as const;
}

test("the generated catalog and cached neighborhood agree at each walk point", () => {
  const cached = districtKeys.map((key) => byKey.get(key)!);
  const game = new Game();
  for (const { key, walk } of haiyunEastStops) {
    game.player = { ...walk, yaw: 0 };
    const site = byKey.get(key)!;
    const ceiling = haiyunEastStampCeiling(key)!;
    expect(site.walkX, key).toBeCloseTo(walk.x, 3);
    expect(site.walkZ, key).toBeCloseTo(walk.z, 3);
    expect(site.ceiling, key).toBe(ceiling);
    expect(table.porches[key], key).toEqual(haiyunEastStampPorch(key));
    const point = footPoint(game, ceiling - 0.01);
    const current = passportCandidates(game, cached);
    expect(
      current.sites.map(({ key }) => key),
      key,
    ).toEqual([key]);
    expect(current.preferred, key).toBe(site);
    expect(passportArrivalSite(key, current.sites), key).toBe(site);
    const nearby = around(point).filter(({ site }) => cached.includes(site));
    const eligible = cached.filter(({ key }) => simingSites.near(key, point));
    expect(
      nearby.map(({ site }) => site.key),
      key,
    ).toEqual([key]);
    expect(
      eligible.map(({ key }) => key),
      key,
    ).toEqual([key]);
    expect(simingSites.near(key, { ...point, y: ceiling + 0.01 }), key).toBe(false);
    expect(simingSites.near(key, { ...point, mode: "bike" }), key).toBe(false);
  }
});

test("reported doors, alleys and court poses reject incorrect cached stamps", () => {
  const cached = districtKeys.map((key) => byKey.get(key)!);
  const game = new Game();
  for (const { id, wrong, far, tread } of reportedDoors) {
    const key = `seaside-${id}` as const;
    const staleKey = `seaside-${wrong}`;
    game.player = { ...far, yaw: 0 };
    const expected = haiyunEastStampApproach(key, far.x, far.z) ? [key] : [];
    expect(matchingPorches(far), id).toEqual(expected);
    const current = passportCandidates(game, cached, staleKey);
    expect(
      current.sites.map(({ key }) => key),
      id,
    ).toEqual(expected);
    expect(current.preferred?.key, id).toBe(expected[0]);
    expect(passportCandidates(game, [byKey.get(staleKey)!], staleKey).sites, id).toEqual([]);
    expect(passportArrivalSite(staleKey, current.sites), id).toBeUndefined();
    const point = footPoint(game);
    const eligible = cached.filter(({ key }) => simingSites.near(key, point));
    expect(
      eligible.map(({ key }) => key),
      id,
    ).toEqual(expected);

    game.player = { ...tread, yaw: 0 };
    const near = passportCandidates(game, cached, staleKey);
    expect(
      near.sites.map(({ key }) => key),
      id,
    ).toEqual([key]);
    expect(near.preferred?.key, id).toBe(key);
    expect(passportArrivalSite(staleKey, near.sites), id).toBeUndefined();
  }

  for (const { x, z } of outside) {
    game.player = { x, z, yaw: 0 };
    const current = passportCandidates(game, cached, "seaside-E07");
    expect(current.sites).toEqual([]);
    expect(current.preferred).toBeUndefined();
    expect(passportArrivalSite("seaside-E07", current.sites)).toBeUndefined();
    const point = footPoint(game);
    expect(around(point).some(({ site }) => cached.includes(site))).toBe(false);
    expect(cached.some(({ key }) => simingSites.near(key, point))).toBe(false);
  }
});
