import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Crowd } from "../src/pages/home/crowd";
import {
  crossesDananBusYard,
  dananRailBlocks,
  dananWaitingPoint,
  nearDananBusYard,
} from "../src/pages/home/danan-pedestrian";
import { Game, distance, type Point } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { coachGap } from "../src/pages/home/transit-camera";
import { Fleet, carBody, playerBody } from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, platformBase } from "../src/pages/home/transit-platform";
import { WalkingGuide, walkingRoute } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const yixuan = walkTarget(directoryPlaces.find((p) => p.key === "b382400")!);
const reviewStarts = [
  { x: -767.07, z: -539.77 },
  { x: -747.88, z: -529.13 },
  { x: -800.34, z: -543 },
] satisfies Point[];

let collisionMap: Game | undefined;
function district() {
  if (collisionMap) return collisionMap;
  const game = new Game();
  // Paint calls are incidental to the synchronous collision map.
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
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Drain all scene sections, including roadside obstacles.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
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
  collisionMap = game;
  return game;
}

function terminal(start: Point, queued: boolean) {
  const map = district();
  const game = new Game();
  game.obstacles = map.obstacles;
  game.footbridge = map.footbridge;
  game.walks = map.walks;
  game.kerbHeight = map.kerbHeight;
  game.player = { x: start.x, z: start.z, yaw: 0 };
  const people = queued ? (game.crowd = new Crowd()).people : [];
  const pedestrians = people.filter((p) => !p.tunnel && p.route.place !== "sand");
  const users = () => [
    carBody(game.car.x, game.car.z, game.car.yaw),
    playerBody(game.player, game.trafficHeight, false),
    ...pedestrians.map((p) => playerBody(p, terrainHeight(p.x, p.z), false)),
  ];
  const fleet = queued ? new Fleet(transitNetwork().routes, users()) : undefined;
  const advance = (dt: number) => fleet?.advance(dt, users);
  if (fleet) {
    game.busAt = (x, z, r, h) =>
      fleet.nearby(x, z, 7 + r).some((bus) => {
        const p = bus.pose;
        return (
          !bus.away &&
          Math.abs(p.x - x) <= 7 + r &&
          Math.abs(p.z - z) <= 7 + r &&
          coachGap(bus, x, terrainHeight(x, z) + h, z, r, h > 0) < 0
        );
      });
    for (let i = 0; i < 1650; i++) {
      game.crowd?.step(0.1, game);
      advance(0.1);
    }
    expect(
      fleet.buses.filter((bus) => !bus.away && nearDananBusYard(bus.pose.x, bus.pose.z)).length,
    ).toBeGreaterThanOrEqual(4);
  }
  return { game, advance };
}

function walk(start: Point, end: Point, queued: boolean, exact = false) {
  const { game, advance } = terminal(start, queued);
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
    advance(dt);
    const { x, z } = game.player;
    if (!game.walkingOnGround || game.busAt?.(x, z, 0.339, 0) || dananRailBlocks(x, z, 0.34)) {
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

// Each queued replay advances the full fleet and crowd by 1,650 ticks
// before the timed walk. Leave the simulated stall and arrival limits intact.
const queuedReplayTimeout = 15_000;
test.each(reviewStarts)(
  "03-B · the walk to Yixuan escapes the bus yard from %o",
  (start) => {
    walk(start, yixuan, false);
    walk(start, yixuan, true);
  },
  queuedReplayTimeout,
);

test("03-B · the exterior grass route avoids the coach queue even when empty", () => {
  const start = reviewStarts[2]!;
  const { game } = terminal(start, false);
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

test(
  "03-B · the reverse route reaches the narrow waiting point with the camera steady",
  () => {
    walk(yixuan, dananWaitingPoint, false, true);
    walk(yixuan, dananWaitingPoint, true, true);
  },
  queuedReplayTimeout,
);
