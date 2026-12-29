import { expect, test } from "bun:test";
import { spawn } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { surfaceHeight } from "../src/pages/home/paving";
import { carBody, Fleet, overlaps, playerBody } from "../src/pages/home/transit-fleet";
import { sample, transitNetwork } from "../src/pages/home/transit-path";
import { directions } from "../src/pages/home/ride-journey";
import { streetLanes, streetPose } from "../src/pages/home/street-traffic";

const { routes, stops } = transitNetwork();
const lanes = streetLanes();
const actors = [
  carBody(spawn.car.x, spawn.car.z, spawn.car.yaw),
  playerBody(spawn.player, terrainHeight(spawn.player.x, spawn.player.z), false),
];

test("traffic uses road lanes and distinct bodies, never the ticket list, an indoor stop or the depot", () => {
  const fleet = new Fleet(routes, actors, lanes);
  expect(fleet.cars.length).toBeGreaterThan(0);
  expect(fleet.cars.length).toBeLessThan(fleet.buses.length);
  expect(fleet.buses.every((b) => !b.motor)).toBe(true);
  expect(new Set(fleet.buses.map((b) => b.track.line.number)).size).toBe(40);
  expect([...stops.keys()].flatMap((id) => directions(routes, id)).length).toBe(217);
  for (const lane of lanes) {
    expect(lane.track).not.toHaveProperty("line");
    expect(lane.track).not.toHaveProperty("calls");
    expect(lane.track.length).toBeGreaterThan(500);
    for (let s = 0; s < lane.track.length; s += 2) {
      const p = sample(lane.track, s);
      const pose = streetPose(lane.track, s, lane.motor);
      if (!Number.isFinite(pose.x + pose.y + pose.z + pose.dx + pose.dz))
        throw Error("non-finite heading");
      if (Math.abs(pose.y - p.y) > 0.12) throw Error("grade discontinuity " + s);
      if (pose.dx * p.dx + pose.dz * p.dz < 0.8) throw Error("wrong heading " + s);
      if (Math.hypot(p.x + 765, p.z + 540) < 29) throw Error("entered Danan berth");
    }
  }
});

test("retaining a single terminal coach does not start its only trip past the stop", () => {
  const fleet = new Fleet(routes, actors, lanes);
  const terminal = fleet.buses.filter((b) => b.runs.length === 1 && b.track.calls.length === 1);
  expect(terminal).toHaveLength(5);
  expect(terminal.filter((b) => b.next !== 0).map((b) => b.track.line.number)).toEqual([]);
  for (const b of terminal) {
    expect(b.s).toBeLessThan(b.track.calls[0]!.s);
    expect(fleet.vehicles.some((other) => other !== b && overlaps(b.pose, other.pose))).toBe(false);
  }
});

test("the two sea lanes join the raised ramps without a lateral dogleg", () => {
  // The road offset and the deck centreline supply distinct vertices
  // at the same junction. A two-metre stride misses the side step.
  for (const [x, z] of [
    [-1362.9, 210.5],
    [-544, 285],
    [-1130.7, 241.5],
  ] as const) {
    let samples = 0;
    let leastAlignment = 1;
    let mostYaw = 0;
    for (const { track, motor } of lanes) {
      const near = track.points.find((p) => p.raised && Math.hypot(p.x - x, p.z - z) < 30);
      if (!near) continue;
      let prev;
      for (let s = Math.max(near.s - 45, 0); s < Math.min(near.s + 45, track.length); s += 0.2) {
        const at = sample(track, s);
        if (Math.hypot(at.x - x, at.z - z) > 12) continue;
        const car = streetPose(track, s, motor);
        leastAlignment = Math.min(leastAlignment, at.dx * car.dx + at.dz * car.dz);
        if (prev)
          mostYaw = Math.max(
            mostYaw,
            Math.abs(
              Math.atan2(prev.dx * car.dz - prev.dz * car.dx, prev.dx * car.dx + prev.dz * car.dz),
            ),
          );
        prev = car;
        samples++;
      }
    }
    expect(samples).toBeGreaterThan(80);
    expect(leastAlignment).toBeGreaterThan(0.98);
    expect(mostYaw).toBeLessThan(0.05);
  }
});

test("the whole ordinary car clears the kerb on the turn off Zengcuoan West Road", () => {
  let passes = 0;
  for (const { track, motor } of lanes) {
    const near = track.points.find((p) => Math.hypot(p.x - 955, p.z - 581) < 5);
    if (!near) continue;
    for (let i = -200; i <= 200; i++) {
      const p = streetPose(track, near.s + i * 0.05, motor);
      if (p.dx > -0.2 || p.dz < 0) continue;
      passes++;
      for (const z of [-p.width, p.width]) {
        for (let j = -24; j <= 24; j++) {
          const x = (p.half * j) / 24;
          const u = p.x + x * p.dx - z * p.dz;
          const v = p.z + x * p.dz + z * p.dx;
          if (surfaceHeight(u, v) < 0) throw Error(motor.name + " over kerb at " + u + ", " + v);
        }
      }
    }
  }
  expect(passes).toBeGreaterThan(250);
});

test("tyres stay on the carriageway at the harbour turn and westbound coastal split", () => {
  const turns = [
    { x: -1282, z: -125 },
    { x: 964, z: 596 },
  ];
  for (const turn of turns) {
    let samples = 0;
    for (const { track, motor } of lanes) {
      for (let s = 0; s < track.length; s += 0.25) {
        const at = sample(track, s);
        if (Math.abs(at.x - turn.x) > 30 || Math.abs(at.z - turn.z) > 30) continue;
        const pose = streetPose(track, s, motor);
        samples++;
        for (const a of [-motor.axle, motor.axle]) {
          for (const b of [motor.width - 0.107, 0.107 - motor.width]) {
            const x = pose.x + a * pose.dx - b * pose.dz,
              z = pose.z + a * pose.dz + b * pose.dx;
            if (surfaceHeight(x, z) < 0)
              throw Error(motor.name + " off the carriageway at " + x + ", " + z);
          }
        }
      }
    }
    expect(samples).toBeGreaterThan(200);
  }
});

test("ambulatory and parked road users stop an approaching private vehicle until their lane clears", () => {
  const lane = lanes[0]!;
  for (const obstacle of ["pedestrian", "parked", "upper deck"]) {
    const fleet = new Fleet([], [], [{ ...lane, offset: 0.31 }]);
    const car = fleet.cars[0]!;
    const initial = car.s,
      at = sample(lane.track, initial + 25);
    const yaw = Math.atan2(at.dx, -at.dz);
    const blocker =
      obstacle === "pedestrian"
        ? playerBody({ ...at, yaw }, at.y, false)
        : { ...carBody(at.x, at.z, yaw), y: at.y + (obstacle === "upper deck" ? 8 : 0) };
    for (let i = 0; i < 130; i++) {
      fleet.advance(0.1, [blocker]);
      expect(overlaps(car.pose, blocker)).toBe(false);
    }
    if (obstacle === "upper deck") {
      expect(car.s).toBeGreaterThan(initial + 40);
      continue;
    }
    expect(car.s).toBeGreaterThan(initial + 5);
    expect(car.s).toBeLessThan(initial + 23);
    expect(car.speed).toBeLessThan(0.1);
    expect(fleet.blocksCar(car.pose.x, car.pose.z, yaw)).toBe(true);
    fleet.advance(7, []);
    expect(car.s).toBeGreaterThan(initial + 28);
  }
});

test("coaches and road cars advance through bends and berths without body overlap or stalled trips", () => {
  const fleet = new Fleet(routes, actors, lanes);
  const distances = new Map<number, number>();
  let crossings = 0;
  const seconds = Number(process.env.XMU_STREET_SECONDS ?? 300);
  for (let i = 0; i < seconds * 10; i++) {
    fleet.advance(0.1, actors);
    for (const car of fleet.cars) {
      if (car.away) continue;
      distances.set(car.index, (distances.get(car.index) ?? 0) + Math.max(0, car.s - car.previous));
      if (Math.abs(car.pose.x - 968) < 10 && Math.abs(car.pose.z - 465) < 10) crossings++;
      if (actors.some((p) => overlaps(p, car.pose))) throw Error("spawn contact");
      for (const other of fleet.nearbyVehicles(car.pose.x, car.pose.z, 10)) {
        if (other !== car && !other.away && overlaps(car.pose, other.pose))
          throw Error("traffic overlap at " + i + ": " + other.index + "/" + car.index);
      }
    }
  }
  expect(crossings).toBeGreaterThan(0);
  for (const car of fleet.cars) {
    expect(distances.get(car.index)).toBeGreaterThan(280);
    if (seconds >= 1800) expect(car.trips).toBeGreaterThan(0);
  }
}, 120000);

// With a fixed delay per bus, a faster bus gains on its partner on
// every round until both leave together. Observe the actual route switch.
test("partners have equal total layovers after serving both halves of J101", () => {
  const pieces = routes.filter((r) => r.line.number === "J101");
  expect(pieces).toHaveLength(2);
  const fleet = new Fleet(pieces, [], [], () => 2);
  const times = fleet.buses.map(() => [] as number[]);
  for (let i = 0; i < 40000 && times.some((v) => v.length < 4); i++) {
    fleet.advance(0.1);
    for (const bus of fleet.buses) {
      const row = times[bus.index]!;
      if (row.length >= 4 || bus.trips === row.length) continue;
      expect(bus.trips).toBe(row.length + 1);
      const prior = pieces.find((r) => r !== bus.track)!;
      const base = prior.length < 1000 ? 65 : 22;
      expect(bus.away).toBeGreaterThanOrEqual(base);
      expect(bus.away).toBeLessThanOrEqual(base + 30);
      row.push(bus.away);
    }
  }
  for (const row of times) expect(row).toHaveLength(4);
  for (const trip of [0, 2]) {
    const total = times.map((row) => row[trip]! + row[trip + 1]!);
    expect(total[0]).toBe(total[1]);
  }
});

test("a single shuttle cycles through the original dwell durations on successive loops", () => {
  const route = routes.find((r) => r.line.number === "海韵高峰专线")!;
  const fleet = new Fleet([route], [], [], () => 1);
  const bus = fleet.buses[0]!;
  const holds: number[] = [];
  for (let i = 0; i < 50000 && holds.length < 3; i++) {
    const previous = bus.calls;
    fleet.advance(0.1);
    if (previous !== bus.calls && route.calls[bus.next - 1]?.id === "teachingBack")
      holds.push(bus.wait);
  }
  expect(holds.sort()).toEqual([5, 5.6, 6.2]);
});
