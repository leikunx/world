import { expect, test } from "bun:test";
import { teachingGate } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import {
  directions,
  findDeparture,
  Ride,
  stoppedAt,
  type Leg,
} from "../src/pages/home/ride-journey";
import { coachGap } from "../src/pages/home/transit-camera";
import {
  carBody,
  coachPose,
  Fleet,
  overlaps,
  playerBody,
  type Body,
} from "../src/pages/home/transit-fleet";
import { sample, transitNetwork } from "../src/pages/home/transit-path";
import { furniture, waitingPoint } from "../src/pages/home/transit-platform";

const sin = Math.sin(teachingGate.yaw);
const cos = Math.cos(teachingGate.yaw);
const gatePoint = (depth: number) => ({
  x: teachingGate.x + depth * sin,
  z: teachingGate.z + depth * cos,
});
const zebraCenter = gatePoint((11.475 + 21.005) / 2);
const zebra: Body = {
  ...zebraCenter,
  y: terrainHeight(zebraCenter.x, zebraCenter.z),
  dx: cos,
  dz: -sin,
  half: 2.735,
  width: (21.005 - 11.475) / 2,
};
const { routes, stops } = transitNetwork();
const east = directions(routes, "zeng");
const west = directions(routes, "zengBack");
const east20 = east.find((leg) => leg.route.line.number === "20")!;
const east22 = east.find((leg) => leg.route.line.number === "22")!;
const west20 = west.find((leg) => leg.route.line.number === "20")!;

type Seed = { leg: Leg; offset: number; speed?: number; wait?: number };
function fleet(...seeds: Seed[]) {
  const result = new Fleet([]);
  for (const [index, { leg, offset, speed = 0, wait = 0 }] of seeds.entries()) {
    const track = leg.route;
    const s = leg.from.s + offset;
    result.buses.push({
      runs: [track],
      run: 0,
      track,
      index,
      s,
      previous: s,
      speed,
      next: track.calls.indexOf(leg.from) + Number(wait > 0),
      wait,
      away: 0,
      scale: 1,
      pose: coachPose(track, s, 1),
      calls: Number(wait > 0),
      trips: 0,
    });
  }
  return result;
}

function crossingWalk(fleet: Fleet) {
  const game = new Game();
  const start = gatePoint(23);
  const yaw = teachingGate.yaw + Math.PI;
  game.player = { ...start, yaw };
  game.view = yaw;
  game.obstacles.push(...furniture(stops.get("zeng")!), ...furniture(stops.get("zengBack")!));
  game.busAt = (x, z, r, h) =>
    fleet
      .nearby(x, z, 7 + r)
      .some((bus) => coachGap(bus, x, terrainHeight(x, z) + h, z, r, h > 0) < 0);
  for (let frame = 0; frame < 260; frame++) {
    game.tick(1 / 60, 0, 1, false, false);
    const rider = playerBody(game.player, game.trafficHeight, false);
    fleet.advance(1 / 60, [rider]);
    expect(fleet.buses.every((bus) => !overlaps(bus.pose, rider))).toBe(true);
    if (game.player.x <= gatePoint(10).x) return;
  }
  expect(game.player.x).toBeLessThanOrEqual(gatePoint(10).x);
}

test("all public calls at 293 leave the painted crossing and waiting ends clear", () => {
  expect(east.map((leg) => leg.route.line.number)).toEqual([
    "20",
    "22",
    "52",
    "318",
    "D100",
    "D520",
  ]);
  expect(west.map((leg) => leg.route.line.number)).toEqual(["20", "22", "D100", "D520"]);
  const calls = routes.flatMap((route) =>
    route.calls
      .filter((call) => call.id === "zeng" || call.id === "zengBack")
      .map((call) => ({ route, call })),
  );
  expect(calls).toHaveLength(11);
  for (const { route, call } of calls) {
    const pose = coachPose(route, call.s, 1);
    expect(overlaps(pose, zebra, 1)).toBe(false);
    const stop = stops.get(call.id)!;
    const game = new Game();
    game.obstacles.push(...furniture(stop));
    for (const side of [1, -1]) {
      const { point, yaw } = waitingPoint(stop, side);
      const person = playerBody({ ...point, yaw }, terrainHeight(point.x, point.z), false);
      expect(game.clearFootstep(point.x, point.z)).toBe(true);
      expect(overlaps(person, pose)).toBe(false);
      expect(overlaps(person, zebra)).toBe(false);
    }
  }
  expect(waitingPoint(stops.get("zeng")!).point.x).toBeCloseTo(975.099, 3);
  expect(waitingPoint(stops.get("zeng")!).point.z).toBeCloseTo(460.594, 3);
});

test("a player crosses on foot with empty lanes, one coach or both coaches dwelling", () => {
  crossingWalk(fleet());
  crossingWalk(fleet({ leg: east20, offset: 0, wait: 8 }));
  crossingWalk(fleet({ leg: east20, offset: 0, wait: 8 }, { leg: west20, offset: 0, wait: 8 }));
});

test("opposing arrivals serve both berths and resume through the crossing", () => {
  const traffic = fleet(
    { leg: east20, offset: -35, speed: 8 },
    { leg: west20, offset: -30, speed: 8 },
  );
  let dwelledTogether = false;
  const passed = new Set<number>();
  for (let step = 0; step < 205; step++) {
    traffic.advance(0.1);
    const [north, south] = traffic.buses;
    dwelledTogether ||= north!.wait > 0 && south!.wait > 0;
    expect(overlaps(north!.pose, south!.pose)).toBe(false);
    for (const bus of traffic.buses) {
      if (!overlaps(bus.pose, zebra, 0.34)) continue;
      expect(bus.speed).toBeGreaterThan(0);
      expect(bus.wait).toBe(0);
      passed.add(bus.index);
    }
  }
  expect(dwelledTogether).toBe(true);
  expect(passed.size).toBe(2);
  expect(traffic.buses.every((bus) => bus.calls === 1 && bus.wait === 0)).toBe(true);
});

test("a northbound follower queues before the zebra until the occupied berth clears", () => {
  const traffic = fleet(
    { leg: east20, offset: 0, wait: 10 },
    { leg: east22, offset: -42, speed: 12 },
  );
  const [leader, follower] = traffic.buses;
  for (let step = 0; step < 100; step++) {
    traffic.advance(0.1);
    expect(overlaps(follower!.pose, zebra, 0.34)).toBe(false);
  }
  expect(leader!.s).toBe(east20.from.s);
  expect(follower!.speed).toBe(0);
  expect(follower!.s - east22.from.s).toBeCloseTo(-22.19, 1);
  crossingWalk(traffic);
  let passed = false;
  for (let step = 0; step < 225; step++) {
    traffic.advance(0.1);
    passed ||= overlaps(follower!.pose, zebra);
    expect(overlaps(leader!.pose, follower!.pose)).toBe(false);
  }
  expect(passed).toBe(true);
  expect(follower!.calls).toBe(1);
});

test("a parked vehicle downstream holds the southbound queue upstream of the zebra", () => {
  const traffic = fleet({ leg: west20, offset: 0, wait: 1 });
  const spot = sample(west20.route, west20.from.s + 20);
  const car = carBody(spot.x, spot.z, Math.atan2(spot.dx, -spot.dz));
  const [bus] = traffic.buses;
  for (let step = 0; step < 70; step++) {
    traffic.advance(0.1, [car]);
    expect(overlaps(bus!.pose, zebra, 0.34)).toBe(false);
  }
  expect(bus!.wait).toBe(0);
  expect(bus!.speed).toBe(0);
  expect(bus!.s).toBeGreaterThan(west20.from.s);
  for (let step = 0; step < 95; step++) traffic.advance(0.1);
  expect(bus!.s).toBeGreaterThan(west20.from.s + 22);
});

test("approaching coaches yield while a person crosses, and an already moving coach stays solid", () => {
  const traffic = fleet(
    { leg: east20, offset: -31, speed: 4 },
    { leg: west20, offset: 0, wait: 1 },
  );
  const person = playerBody({ ...zebraCenter, yaw: teachingGate.yaw + Math.PI }, zebra.y, false);
  for (let step = 0; step < 60; step++) {
    traffic.advance(0.1, [person]);
    expect(traffic.buses.every((bus) => !overlaps(bus.pose, zebra, 0.34))).toBe(true);
  }
  expect(traffic.buses.every((bus) => bus.speed === 0)).toBe(true);
  crossingWalk(traffic);

  const committed = fleet({ leg: east20, offset: -20.5, speed: 3 });
  const [bus] = committed.buses;
  const spot = sample(east20.route, bus!.s + 8);
  const late = playerBody({ ...spot, yaw: teachingGate.yaw }, spot.y, false);
  expect(overlaps(bus!.pose, zebra)).toBe(true);
  for (let step = 0; step < 50; step++) {
    committed.advance(0.1, [late]);
    expect(overlaps(bus!.pose, late)).toBe(false);
  }
  expect(bus!.speed).toBe(0);
  for (let step = 0; step < 100; step++) committed.advance(0.1);
  expect(bus!.s).toBeGreaterThanOrEqual(east20.from.s);
});

function boarding(leg: Leg, traffic: Fleet, position?: { x: number; z: number }) {
  const stop = stops.get(leg.from.id)!;
  const { point, yaw } = waitingPoint(stop);
  const at = position ?? point;
  const player = playerBody({ ...at, yaw }, terrainHeight(at.x, at.z), false);
  const car = carBody(0, 0, 0);
  const bodies = [car, player];
  return findDeparture(leg, traffic.buses, {
    fixed: { car, player },
    bodies: () => bodies,
    moved: () => traffic.invalidatePositions(),
    advance: () => traffic.advance(0.1, bodies),
  });
}

test("both 293 platforms still board into the correct public route and next stop", () => {
  for (const { leg, point } of [
    { leg: east20, point: { x: 974.53, z: 460.88 } }, // Earlier 293 save near the east curb.
    { leg: east20 },
    { leg: west20 },
  ]) {
    const traffic = fleet({ leg, offset: -48 });
    const result = boarding(leg, traffic, point).next();
    expect(result.done).toBe(true);
    expect(result.value).toBe(traffic.buses[0]);
    const bus = stoppedAt(leg, traffic.buses)!;
    expect(bus.s).toBe(leg.from.s);
    expect(overlaps(bus.pose, zebra, 0.34)).toBe(false);
    expect(new Ride(bus).next).toBe(leg.next);
  }
});

test("a ticket waits for a coach already crossing before placing a departure at the east berth", () => {
  const traffic = fleet({ leg: east20, offset: -55 }, { leg: east22, offset: -20, speed: 6 });
  const [departure, passing] = traffic.buses;
  const wait = boarding(east20, traffic);
  expect(overlaps(passing!.pose, zebra)).toBe(true);
  let result = wait.next();
  expect(result.done).toBe(false);
  for (let step = 0; !result.done && step < 400; step++) result = wait.next();
  expect(result.done).toBe(true);
  expect(result.value).toBe(departure);
  expect(overlaps(passing!.pose, zebra)).toBe(false);
  expect(stoppedAt(east20, traffic.buses)).toBe(departure);
});
