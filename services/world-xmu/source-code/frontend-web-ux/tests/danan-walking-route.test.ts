import { expect, test } from "bun:test";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import {
  crossesDananBusYard,
  dananRailBlocks,
  dananWaitingPoint,
} from "../src/pages/home/danan-pedestrian";
import { distance, type Point } from "../src/pages/home/game";
import { campusGame } from "./campus-fixture";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, platformBase } from "../src/pages/home/transit-platform";
import { WalkingGuide, walkingRoute } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const yixuan = walkTarget(directoryPlaces.find((p) => p.key === "b382400")!);
// The browser replay in terminal-escape covers all three archived starts
// with traffic. Exercise the empty yard and the exact return here.
function terminal(start: Point) {
  const game = campusGame(true);
  const stops = transitNetwork().stops;
  for (const stop of stops.values()) game.obstacles.push(...furniture(stop));
  const stop = stops.get("south")!;
  const { y, slope } = platformBase(stop);
  game.kerbHeight = (x, z) => {
    const a = x - stop.x;
    const b = z - stop.z;
    const u = a * stop.dx + b * stop.dz;
    const v = b * stop.dx - a * stop.dz;
    if (Math.abs(u) <= 0.665 && Math.abs(v) <= 0.28) return y + slope * u;
  };
  game.player = { x: start.x, z: start.z, yaw: 0 };
  return game;
}

function walk(start: Point, end: Point, exact = false) {
  const game = terminal(start);
  expect(game.solid(start.x, start.z, 0.34)).toBe(false);
  const route = new WalkingGuide(game, end, exact);
  for (let i = 0; i < 1000 && route.state === "planning"; i++) route.update();
  expect(route.state).toBe("ready");
  route.toggleFollow();
  const radius = exact ? 0.4 : 1.65;
  const view = game.view;
  let motion = start;
  let stalled = 0;
  for (let i = 0; i < 65 / dt && route.following && distance(game.player, end) >= radius; i++) {
    const input = route.steer(0, 1, dt, exact);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
    if (i % 5 === 0) route.update();
    const { x, z } = game.player;
    if (!game.walkingOnGround || dananRailBlocks(x, z, 0.34)) {
      throw new Error("Unsafe walk at " + JSON.stringify(game.player));
    }
    if (distance(game.player, motion) > 0.48) {
      motion = { x, z };
      stalled = 0;
    } else if ((stalled += dt) > 18) {
      throw new Error("Stalled at " + JSON.stringify(game.player));
    }
  }
  for (let i = 0; i < 1 / dt; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, end)).toBeLessThan(exact ? 0.4 : 3);
  expect(game.relocations).toBe(0);
  if (exact) expect(game.view).toBe(view);
}

test("03-B · the empty yard has a walkable exit to Yixuan", () => {
  walk({ x: -767.07, z: -539.77 }, yixuan);
});

test("03-B · the exterior grass route avoids the coach queue even when empty", () => {
  const start = { x: -800.34, z: -543 };
  const game = terminal(start);
  const route = walkingRoute(game, yixuan);
  let next = route.next();
  while (!next.done) next = route.next();
  expect(next.value?.at(-1)).toEqual(yixuan);
  let from = start;
  for (const to of next.value!) {
    expect(crossesDananBusYard(from, to)).toBe(false);
    from = to;
  }
});

test("03-B · the reverse route reaches the narrow waiting point with the camera steady", () => {
  walk(yixuan, dananWaitingPoint, true);
});
