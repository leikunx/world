import { expect, test } from "bun:test";
import { dananWaitingPoint } from "../src/pages/home/danan-pedestrian";
import { spawn } from "../src/pages/home/opening-route";
import { terrainHeight } from "../src/pages/home/relief";
import {
  directions,
  findDeparture,
  stoppedAt,
  type DepartureIssue,
  type Leg,
} from "../src/pages/home/ride-journey";
import {
  Fleet,
  carBody,
  coachPose,
  overlaps,
  playerBody,
  type Body,
} from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";

const { routes } = transitNetwork();
const legs = directions(routes, "south");
const car = carBody(spawn.car.x, spawn.car.z, spawn.car.yaw);
const person = (point: { x: number; z: number }) =>
  playerBody({ ...point, yaw: spawn.player.yaw }, terrainHeight(point.x, point.z), false);

function departure(leg: Leg, fleet: Fleet, player: Body, parked = car) {
  let issue: DepartureIssue | undefined;
  let steps = 0;
  const bodies = [parked, player];
  const search = findDeparture(leg, fleet.buses, {
    fixed: { car: parked, player },
    bodies: () => bodies,
    advance(holdDananEntry) {
      steps++;
      fleet.advance(0.1, bodies, holdDananEntry);
    },
    moved: () => fleet.invalidatePositions(),
    blocked: (reason) => {
      issue = reason;
    },
  });
  let result = search.next();
  while (!result.done) result = search.next();
  return { bus: result.value, issue, steps };
}

test("公交车票明确识别实际停在车道上的汽车", () => {
  const leg = legs.find(({ route }) => route.line.number === "1")!;
  const where = coachPose(leg.route, leg.from.s, 1);
  const parked = carBody(where.x, where.z, 0);
  const fleet = new Fleet(routes, [parked]);
  const rider = person(dananWaitingPoint);
  expect(departure(leg, fleet, rider, parked)).toEqual({
    bus: undefined,
    issue: "parked-car",
    steps: 0,
  });
});

test("自然到站的 1 路允许直接上车，仍保护车旁行人和被挡的出站车道", () => {
  const leg = legs.find(({ route }) => route.line.number === "1")!;
  const fleet = new Fleet(
    routes.filter((route) => route.line === leg.route.line),
    [car],
  );
  let here = stoppedAt(leg, fleet.buses);
  for (let step = 0; step < 5000 && !here; step++) {
    fleet.advance(0.1, [car]);
    here = stoppedAt(leg, fleet.buses);
  }
  expect(here).toBeDefined();
  const bus = here!;
  const calls = bus.calls;
  const adjacent = [
    { x: -774.2671, z: -540.7061, offset: -5 },
    { x: -770.5171, z: -539.8061, offset: 4 },
  ];
  for (const { x, z, offset } of adjacent) {
    const rider = playerBody({ x, z, yaw: 0 }, terrainHeight(x, z), false);
    const envelope = coachPose(leg.route, leg.from.s + offset, bus.scale);
    expect(overlaps(rider, envelope, 0.13)).toBe(true);
    expect(fleet.buses.some((coach) => !coach.away && overlaps(rider, coach.pose, 0.13))).toBe(
      false,
    );
    expect(departure(leg, fleet, rider)).toEqual({ bus, issue: undefined, steps: 0 });
  }
  expect(bus.calls).toBe(calls);

  expect(departure(leg, fleet, person(bus.pose))).toEqual({
    bus: undefined,
    issue: "player",
    steps: 0,
  });
  const ahead = coachPose(leg.route, leg.from.s + 12, bus.scale);
  const parked = carBody(ahead.x, ahead.z, 0);
  expect(overlaps(parked, bus.pose, 0.13)).toBe(false);
  expect(departure(leg, fleet, person(dananWaitingPoint), parked)).toEqual({
    bus: undefined,
    issue: "parked-car",
    steps: 0,
  });
});
