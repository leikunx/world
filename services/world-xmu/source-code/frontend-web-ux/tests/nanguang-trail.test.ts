import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, type Point } from "../src/pages/home/game";
import { distanceToSegment, type Pair } from "../src/pages/home/geography";
import { nanguangTrailArea, nanguangTrailPlaces } from "../src/pages/home/nanguang-trail";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { walkingArea } from "../src/pages/home/walking-area";
import { walkingLocation } from "../src/pages/home/walking-location";
import { WalkingGuide } from "../src/pages/home/walking-route";

const foot = walkTarget(nanguangTrailPlaces[0]!);
const top = walkTarget(nanguangTrailPlaces[1]!);
const bend = { x: -605.3, z: -28 };
const lantern = { x: -573.95, z: -108.52 };
const arcade = { x: -584.61, z: -98.36 };
const dt = 1 / 60;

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
      // Register the roads, collisions, and ground surfaces at this tier.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function face(game: Game, to: Point) {
  const { x, z } = game.player;
  game.view = game.player.yaw = Math.atan2(to.x - x, z - to.z);
}

function stand(game: Game, at: Point) {
  game.player = { x: at.x, z: at.z, yaw: 0 };
  game.speed = game.manualView = 0;
}

const pair = ({ x, z }: Point): Pair => [x, z];
const lowerFlight = [pair(foot), pair(bend)] as const;
const upperFlight = [pair(bend), pair(top)] as const;

function walk(game: Game, to: Point, guide?: WalkingGuide, onSteps = true) {
  const startHeight = game.trafficHeight;
  const relocations = game.relocations;
  let low = startHeight;
  let high = startHeight;
  let lastHeight = startHeight;
  let bendGap = distance(game.player, bend);
  let drift = 0;
  let lowerTreads = 0;
  let upperTreads = 0;
  for (
    let i = 0;
    i < 6400 && distance(game.player, to) > 0.21 && (!guide || guide.following);
    i++
  ) {
    const input = guide?.steer(0, 1, dt, false);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    if (i % 3 === 0) guide?.update();
    const { x, z } = game.player;
    if (!game.walkingOnGround || game.solid(x, z, 0.338) || game.relocations !== relocations) {
      throw new Error(`Invalid walking contact at ${x}, ${z}`);
    }
    if (!onSteps) continue;
    const y = game.trafficHeight;
    if (Math.abs(y - lastHeight) > 0.23) throw new Error(`Height jump at ${x}, ${z}`);
    lastHeight = y;
    low = Math.min(low, y);
    high = Math.max(high, y);
    bendGap = Math.min(bendGap, distance(game.player, bend));
    const edgeGap = Math.min(
      distanceToSegment(x, z, ...lowerFlight),
      distanceToSegment(x, z, ...upperFlight),
    );
    drift = Math.max(drift, edgeGap);
    if (y - terrainHeight(x, z) > 0.025) {
      if (z < bend.z - 1) lowerTreads++;
      if (z > bend.z + 1) upperTreads++;
    }
  }
  for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.25);
  expect(game.relocations).toBe(relocations);
  return { low, high, bendGap, drift, lowerTreads, upperTreads };
}

function follow(game: Game, to: Point, onSteps = true) {
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    return walk(game, to, guide, onSteps);
  } finally {
    guide.dispose();
  }
}

test("Nanguang search offers the original middle point and the two meeting points", () => {
  const results = searchPlaces("南光林间石阶", "校园风光");
  expect(results[0]).toMatchObject({ key: "nanguang-garden", view: "?scene=dining-walk&angle=3" });
  expect(walkTarget(results[0]!)).toMatchObject({ x: -606.5, z: -35 });
  expect(results[0]?.noStamp).toBeUndefined();
  for (const [place, query] of [
    [nanguangTrailPlaces[0]!, "南光石阶坡脚"],
    [nanguangTrailPlaces[1]!, "南光石阶坡顶"],
  ] as const) {
    expect(results).toContain(place);
    expect(searchPlaces(query, "")[0]).toBe(place);
    expect(place.noStamp).toBe(true);
    expect(walkTarget(place).entrance).toEqual(bend);
  }
});

test("Nanguang labels mark the two branches and bend without reaching the residence", () => {
  const game = district(false);
  for (const [x, z, name] of [
    [-611.82, -61.17, "南光林间石阶 · 坡脚"],
    [-617.4, -59.85, "南光林间石阶 · 坡脚"],
    [-605.8, -60.28, "南光林间石阶 · 坡脚"],
    [-605.3, -28, "南光林间石阶 · 转弯处"],
    [-608.57, -38.68, "南光林间石阶"],
    [-585.85, 0.85, "南光林间石阶 · 坡顶"],
    [-584, 3.6, "南光林间石阶 · 坡顶"],
  ] as const) {
    stand(game, { x, z });
    expect(walkingLocation(game, walkingArea(game)).name).toBe(name);
  }
  stand(game, foot);
  const broadArea = walkingArea(game);
  expect(walkingLocation(game, broadArea, false)).toBe(broadArea);
  stand(game, arcade);
  expect(nanguangTrailArea(arcade.x, arcade.z)).toBeUndefined();
  expect(walkingLocation(game, walkingArea(game)).name).toContain("芙蓉1号楼");
  expect(nanguangTrailArea(lantern.x, lantern.z)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`Nanguang steps keep both manual and guided walks on both flights · ${high ? "high" : "low"}`, () => {
    const game = district(high);
    for (const [from, to] of [
      [foot, top],
      [top, foot],
    ] as const) {
      expect(game.solid(from.x, from.z, 0.72)).toBe(false);
      stand(game, from);
      face(game, bend);
      const first = walk(game, bend);
      face(game, to);
      const second = walk(game, to);
      expect(first.drift).toBeLessThan(0.2);
      expect(second.drift).toBeLessThan(0.2);
      expect(first.lowerTreads + second.lowerTreads).toBeGreaterThan(250);
      expect(first.upperTreads + second.upperTreads).toBeGreaterThan(250);
      const rise = Math.max(first.high, second.high) - Math.min(first.low, second.low);
      expect(rise).toBeGreaterThan(5.8);
    }
    stand(game, foot);
    for (const to of [top, foot]) {
      const traced = follow(game, to);
      expect(traced.bendGap).toBeLessThan(0.8);
      expect(traced.drift).toBeLessThan(0.66);
      expect(traced.lowerTreads).toBeGreaterThan(250);
      expect(traced.upperTreads).toBeGreaterThan(250);
      expect(traced.high - traced.low).toBeGreaterThan(5.8);
    }
    expect(game.relocations).toBe(0);
    for (const place of nanguangTrailPlaces) {
      const stand = walkStart(place);
      expect(game.teleportLanding(stand, stand.yaw)).toEqual(stand);
    }
  });

  test(`Nanguang lower branch connects to the Furong One lantern approach · ${high ? "high" : "low"}`, () => {
    const game = district(high);
    stand(game, foot);
    follow(game, lantern, false);
    follow(game, foot, false);
    expect(game.relocations).toBe(0);
  });
}
