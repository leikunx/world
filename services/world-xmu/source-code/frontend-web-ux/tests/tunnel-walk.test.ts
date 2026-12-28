import { expect, test } from "bun:test";
import { Game, distance, type Point } from "../src/pages/home/game";
import { borePoint } from "../src/pages/home/mural-space";
import { tunnelDirectoryStop } from "../src/pages/home/tunnel-directory";
import { type WalkSurfacePoint } from "../src/pages/home/tunnel-walk";
import { WalkingGuide } from "../src/pages/home/walking-route";

function directoryTarget(key: string) {
  const {
    walk: [x, z],
    look: [lookX, lookZ],
    pitch,
    surface,
  } = tunnelDirectoryStop(key)!;
  return { x, z, entrance: { x: lookX, z: lookZ }, pitch, surface };
}

const west = directoryTarget("furong-tunnel-west");
const east = directoryTarget("furong-tunnel-east");
const murals = directoryTarget("furong-tunnel-murals");

function guideFrom(game: Game, target: WalkSurfacePoint) {
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  return guide;
}

function follow(game: Game, target: WalkSurfacePoint, guide: WalkingGuide) {
  const relocations = game.relocations;
  const dt = 1 / 60;
  let leftBore = false;
  let passedThroughBore = game.underground;
  guide.toggleFollow();
  for (let i = 0; i < 7500 && guide.following && distance(game.player, target) >= 0.4; i++) {
    const move = guide.steer(0, 1, dt, false);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
    passedThroughBore ||= game.underground;
    leftBore ||= passedThroughBore && !game.underground;
  }
  guide.dispose();

  expect(distance(game.player, target)).toBeLessThan(0.4);
  expect(game.relocations).toBe(relocations);
  expect(game.underground).toBe(target.surface === "bore");
  return { passedThroughBore, leftBore };
}

function startAt(game: Game, point: Point) {
  expect(game.walkTo(point, 0)).toBe(true);
  expect(distance(game.player, point)).toBeCloseTo(0, 3);
}

test("ground navigation to the murals enters the nearest portal and finishes underground", () => {
  for (const portal of [west, east]) {
    const game = new Game();
    startAt(game, portal);
    expect(game.underground).toBe(false);

    const guide = guideFrom(game, murals);
    expect(guide.remaining).toBeLessThan(525);
    expect(follow(game, murals, guide)).toEqual({ passedThroughBore: true, leftBore: false });
  }
});

test("walkers already in the bore reach the murals in either direction without leaving the tunnel", () => {
  // The western origin is on the bench shoulder. The route has to move
  // sideways into the open passage before heading to the boat mural.
  for (const [station, side] of [
    [14.7, 3.05],
    [735, 2.4],
  ] as const) {
    const game = new Game();
    const [x, , z] = borePoint(station, side, 0);
    startAt(game, { x, z });
    expect(game.underground).toBe(true);

    const guide = guideFrom(game, murals);
    expect(guide.remaining).toBeLessThan(505);
    expect(follow(game, murals, guide)).toEqual({ passedThroughBore: true, leftBore: false });
  }
});

test("the surface directly above the boat is not a valid shortcut to the murals", () => {
  const game = new Game();
  startAt(game, murals);
  game.onOverpass = true;
  expect(game.underground).toBe(false);

  const guide = guideFrom(game, murals);
  expect(guide.remaining).toBeGreaterThan(500);
  expect(guide.aim).toBeDefined();
  expect(distance(guide.aim!, murals)).toBeGreaterThan(1);
  guide.dispose();
});

test("ground targets at either portal still allow an uninterrupted full tunnel crossing", () => {
  for (const [from, to] of [
    [west, east],
    [east, west],
  ] as const) {
    const game = new Game();
    startAt(game, from);
    const guide = guideFrom(game, to);
    expect(guide.remaining).toBeGreaterThan(1000);
    expect(guide.remaining).toBeLessThan(1050);
    expect(follow(game, to, guide)).toEqual({ passedThroughBore: true, leftBore: true });
  }
});
