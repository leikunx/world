import { expect, test } from "bun:test";
import { dananInsideWaitingPoint, dananWaitingPoint } from "../src/pages/home/danan-pedestrian";
import { Game } from "../src/pages/home/game";
import { directions, findDeparture, waitingRadius, type Leg } from "../src/pages/home/ride-journey";
import { streetLanes } from "../src/pages/home/street-traffic";
import { Fleet, carBody, coachPose, overlaps, playerBody } from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import type { PlatformId } from "../src/pages/home/transit-stops";

const { routes, stops } = transitNetwork();
const { car } = new Game();
const parked = carBody(car.x, car.z, car.yaw);
const fleet = () => new Fleet(routes, [parked], streetLanes());

test("the whole arrival circle clears all departures even when the walker turns to the sign", () => {
  const { buses } = fleet();
  let count = 0;
  let options = 0;
  for (const [id, stop] of stops) {
    const legs = directions(routes, id);
    if (!legs.length) continue;
    options += legs.length;
    const points =
      id === "south"
        ? [dananWaitingPoint, dananInsideWaitingPoint]
        : [waitingPoint(stop).point, waitingPoint(stop, -1).point];
    for (const point of points) {
      const radius = waitingRadius(point, legs, buses);
      // The guide stops steering at 0.018. A zero radius would never report arrival.
      expect(radius).toBeGreaterThan(0.1);
      expect(radius).toBeLessThanOrEqual(0.4);
      count++;
      for (const { route, from } of legs) {
        const bus = buses.find((b) => b.runs.includes(route))!;
        for (let d = -5; d <= 12; d++) {
          const coach = coachPose(route, from.s + d, bus.scale);
          const x = point.x - coach.x,
            z = point.z - coach.z;
          // Test the extreme positions on both coach axes and the largest
          // player projection. This uses the actual ticket overlap test.
          for (const [dx, dz] of [
            [coach.dx, coach.dz],
            [-coach.dz, coach.dx],
          ] as const) {
            const side = Math.sign(x * dx + z * dz);
            const edge = {
              x: point.x - dx * side * (radius - 1e-7),
              z: point.z - dz * side * (radius - 1e-7),
            };
            for (const angle of [0, Math.PI / 4]) {
              const p = playerBody({ ...edge, yaw: Math.atan2(dx, -dz) + angle }, coach.y, false);
              if (overlaps(p, coach, 0.13))
                throw new Error("unsafe guidance " + id + " " + route.line.number + " at " + d);
            }
          }
        }
      }
    }
  }
  expect(count).toBe(80);
  expect(options).toBe(217);
});

// Current occupancy and the next coach use different parts of the lane.
function attempt(f: Fleet, leg: Leg, position?: { x: number; z: number; yaw: number }) {
  const player = position && playerBody(position, stops.get(leg.from.id)!.y, false);
  const bodies = () => (player ? [parked, player] : [parked]);
  let issue: string | undefined;
  const search = findDeparture(leg, f.buses, {
    bodies,
    fixed: { car: parked, player },
    blocked: (reason) => {
      issue = reason;
    },
    moved: () => f.invalidatePositions(),
    traffic: f.cars,
    advance: (hold) => f.advance(0.1, bodies, hold),
  });
  let result = search.next();
  while (!result.done) result = search.next();
  return { bus: result.value, issue };
}

const cases: [PlatformId, string, number, number, number, boolean][] = [
  ["teachingBack", "海韵高峰专线", 871.249009, 449.525131, -2.765059, false],
  ["teaching", "海韵高峰专线", 888.867618, 449.979727, 0.721765, false],
  ["yard", "21", 45.719136, 391.305831, -0.532844, true],
  ["xibianBack", "20", 1012.063447, 176.855974, -0.359219, true],
  ["flats", "20", 1163.29495, -172.205392, 0.033661, false],
];

for (const [id, line, x, z, yaw, canBoardHere] of cases) {
  test(id + " retains the original lane refusal and distinguishes an arrived coach", () => {
    const f = fleet();
    const legs = directions(routes, id);
    const leg = legs.find((l) => l.route.line.number === line)!;
    const start = { x, z, yaw };
    expect(attempt(f, leg, start)).toEqual({ issue: "player", bus: undefined });
    const { point } = waitingPoint(stops.get(id)!);
    const radius = waitingRadius(point, legs, f.buses);
    const gap = Math.hypot(x - point.x, z - point.z);
    expect(gap).toBeGreaterThan(radius);
    const safe = {
      x: point.x + ((x - point.x) * radius * 0.999) / gap,
      z: point.z + ((z - point.z) * radius * 0.999) / gap,
      yaw,
    };
    const { bus, issue } = attempt(f, leg, safe);
    expect(issue).toBeUndefined();
    expect(bus).toBeDefined();
    const here = attempt(f, leg, start);
    if (canBoardHere) expect(here.bus).toBe(bus);
    else expect(here.issue).toBe("player");
    expect(attempt(f, leg, safe).bus).toBe(bus);
  });
}
