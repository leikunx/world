import { expect, test } from "bun:test";
import { Scene } from "three";
import { around, siteById } from "../../backend-service/social-sites";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { ExteriorDiscovery, requiresExteriorDiscovery } from "../src/pages/home/exterior-discovery";
import { Game } from "../src/pages/home/game";

const key = "osm-1587334105";
const landing = { x: 1274.7, z: -861.6 };
const windows = { x: 1280.5, z: -865.01 };
const corner = { x: 1289.88, z: -859.32 };
const farView = { x: 1305.98, z: -834.54 };
const reviewerYaw = 0.8627343886930937;
const towardWall = -0.256;

function setup() {
  const game = new Game();
  buildings(Campus.forWorld(new Scene(), game, false));
  const discovery = new ExteriorDiscovery();
  return { game, discovery };
}

function advanceFor(game: Game, discovery: ExteriorDiscovery, seconds: number, forward = 1) {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    game.tick(1 / 60, 0, forward, false, false, 0);
    discovery.step(game, !!forward);
  }
}

function siteIsNearby(game: Game) {
  return around({ ...game.subject, y: game.height }).some(({ site }) => site.key === key);
}

function distanceFrom(game: Game, point: { x: number; z: number }) {
  return Math.hypot(game.subject.x - point.x, game.subject.z - point.z);
}

test("the directory landing is nearby without satisfying the exterior discovery", () => {
  const { game, discovery } = setup();
  const site = siteById(key)!;
  expect(site).toMatchObject({ walkX: landing.x, walkZ: landing.z });
  expect(site.outline.slice(0, 4)).toEqual([1265.7, -861.5, 1291.3, -868.2]);
  expect(requiresExteriorDiscovery(key)).toBe(true);
  expect(requiresExteriorDiscovery("osm-1213243560")).toBe(false);
  expect(requiresExteriorDiscovery("haiyun-housing")).toBe(false);
  expect(game.walkTo(landing, reviewerYaw, -0.17)).toBe(true);
  expect(distanceFrom(game, landing)).toBe(0);
  expect(siteIsNearby(game)).toBe(true);
  advanceFor(game, discovery, 0.5, 0);
  game.view += Math.PI;
  advanceFor(game, discovery, 0.5, 0);
  expect(discovery.keyAt(game)).toBeUndefined();
});

test("the reviewer’s window-side walk earns an invitation and a later jump clears it", () => {
  const { game, discovery } = setup();
  expect(game.walkTo(landing, reviewerYaw, -0.17)).toBe(true);
  advanceFor(game, discovery, 1);
  expect(discovery.keyAt(game)).toBeUndefined();
  advanceFor(game, discovery, 0.73);
  expect(distanceFrom(game, windows)).toBeLessThan(1);
  expect(siteIsNearby(game)).toBe(true);
  expect(discovery.keyAt(game)).toBe(key);

  advanceFor(game, discovery, 0.5, 0);
  expect(discovery.keyAt(game)).toBe(key);
  const outdoor = {
    relocations: game.relocations,
    subject: corner,
    walkingOnGround: true,
    underground: false,
  };
  expect(discovery.keyAt(outdoor)).toBe(key);
  expect(discovery.keyAt({ ...outdoor, subject: farView })).toBeUndefined();
  expect(game.walkTo(windows, reviewerYaw)).toBe(true);
  expect(discovery.keyAt(game)).toBeUndefined();
  advanceFor(game, discovery, 0.5, 0);
  expect(discovery.keyAt(game)).toBeUndefined();
});

test("pushing against the modeled wall cannot count as a walk", () => {
  const { game, discovery } = setup();
  expect(game.walkTo(landing, towardWall, -0.17)).toBe(true);
  advanceFor(game, discovery, 4);
  expect(distanceFrom(game, landing)).toBeLessThan(2);
  expect(siteIsNearby(game)).toBe(true);
  expect(discovery.keyAt(game)).toBeUndefined();
});

test("walking back from the lawn counts after first backing away from the wall", () => {
  const { game, discovery } = setup();
  expect(game.walkTo(landing, towardWall, -0.17)).toBe(true);
  advanceFor(game, discovery, 2.4, -1);
  expect(distanceFrom(game, landing)).toBeGreaterThan(6);
  expect(discovery.keyAt(game)).toBeUndefined();
  advanceFor(game, discovery, 2.4);
  expect(distanceFrom(game, landing)).toBeLessThan(2);
  expect(discovery.keyAt(game)).toBe(key);
});

test("riding from the lawn to the windows gives no invitation when the rider dismounts", () => {
  const { game, discovery } = setup();
  const lawn = { x: 1273, z: -853 };
  expect(game.walkTo(lawn, 0.17)).toBe(true);
  game.toggleBike();
  expect(game.biking).toBe(true);
  advanceFor(game, discovery, 1.5);
  expect(distanceFrom(game, lawn)).toBeGreaterThan(8);
  expect(siteIsNearby(game)).toBe(true);
  expect(discovery.keyAt(game)).toBeUndefined();
  game.toggleBike();
  expect(game.walkingOnGround).toBe(true);
  advanceFor(game, discovery, 0.5, 0);
  expect(discovery.keyAt(game)).toBeUndefined();
});

test("loading a save beside the windows clears an earned but unrecorded approach", () => {
  const { game, discovery } = setup();
  expect(game.walkTo(landing, reviewerYaw, -0.17)).toBe(true);
  advanceFor(game, discovery, 1.73);
  expect(discovery.keyAt(game)).toBe(key);
  const saved = game.snapshot();
  game.restore(saved);
  expect(distanceFrom(game, saved.player)).toBe(0);
  expect(siteIsNearby(game)).toBe(true);
  expect(discovery.keyAt(game)).toBeUndefined();
  advanceFor(game, discovery, 1, 0);
  expect(discovery.keyAt(game)).toBeUndefined();
});

test("idle movement, short shuffles and non-exterior steps cannot supply approach evidence", () => {
  const discovery = new ExteriorDiscovery();
  const step = (
    x: number,
    z: number,
    moving: boolean,
    walkingOnGround = true,
    underground = false,
    floor = 0,
  ) => {
    const game = {
      subject: { x, z },
      relocations: 0,
      walkingOnGround,
      underground,
      footSupport: { floor },
    };
    discovery.step(game, moving);
    return discovery.keyAt(game);
  };
  expect(step(landing.x, landing.z, false)).toBeUndefined();
  expect(step(windows.x, windows.z, false)).toBeUndefined();
  for (let i = 0; i < 12; i++) {
    expect(step(windows.x + 0.4, windows.z, true)).toBeUndefined();
    expect(step(windows.x, windows.z, true)).toBeUndefined();
  }
  expect(step(landing.x, landing.z, true, false)).toBeUndefined();
  expect(step(windows.x, windows.z, true, false)).toBeUndefined();
  expect(step(landing.x, landing.z, true, true, true)).toBeUndefined();
  expect(step(windows.x, windows.z, true, true, true)).toBeUndefined();
  expect(step(landing.x, landing.z, true, true, false, 2)).toBeUndefined();
  expect(step(windows.x, windows.z, true, true, false, 2)).toBeUndefined();
  expect(step(windows.x, windows.z, true)).toBeUndefined();
});
