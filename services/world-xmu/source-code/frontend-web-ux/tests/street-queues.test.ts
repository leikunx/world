import { expect, test } from "bun:test";
import { CanvasTexture, MeshLambertMaterial, Scene } from "three";
import {
  dananGateApproach,
  dananInsideWaitingPoint,
  dananPedestrianPaths,
  dananRailBlocks,
  dananWaitingPoint,
  dananWestApproach,
} from "../src/pages/home/danan-pedestrian";
import { Game, distance, type Point } from "../src/pages/home/game";
import { buildGate } from "../src/pages/home/opening";
import { canopy, flowers } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";
import { coachGap } from "../src/pages/home/transit-camera";
import { streetLanes } from "../src/pages/home/street-traffic";
import {
  carBody,
  coachPose,
  Fleet,
  fullService,
  playerBody,
} from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture } from "../src/pages/home/transit-platform";
import { walkClear } from "../src/pages/home/walking-route";

const site = transitNetwork();
const south = site.stops.get("south")!;
const approaches = [
  dananWestApproach,
  dananGateApproach,
  dananWaitingPoint,
  dananInsideWaitingPoint,
];
const starts = [
  { x: -767.07, z: -539.77 },
  { x: -753.01, z: -527.97 },
  { x: -747.88, z: -529.13 },
  { x: -778.85, z: -530.91 },
  { x: -800.34, z: -543 },
];

const key = (p: Point) => `${p.x},${p.z}`;
const paths = dananPedestrianPaths.map((line) => line.map(([x, z]) => ({ x, z })));
const legs = paths.flatMap((line) => line.slice(1).map((p, i) => [line[i]!, p] as const));
const nodes = [...new Map(paths.flat().map((p) => [key(p), p])).values()];

function terminal() {
  const game = new Game();
  const material = new MeshLambertMaterial();
  buildGate(
    new Scene(),
    game,
    false,
    new CanvasTexture({ width: 128, height: 128 } as HTMLCanvasElement),
    new Map([
      [canopy, material],
      [flowers, material],
    ]),
  );
  game.obstacles.push(...furniture(south));
  return game;
}

function clear(game: Game, a: Point, b: Point, starting = false) {
  if (!walkClear(game, a, b, starting)) return false;
  // Sample the rails independently of the route's ground collision index.
  const length = distance(a, b);
  const steps = Math.max(1, Math.ceil(length / 0.24));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const radius = starting ? Math.min(0.72, 0.34 + t * length * 0.18) : 0.72;
    if (dananRailBlocks(a.x + t * (b.x - a.x), a.z + t * (b.z - a.z), radius)) return false;
  }
  return true;
}

function pathsFrom(game: Game) {
  const links = new Map<string, string[]>();
  for (const [a, b] of legs) {
    if (!clear(game, a, b) || !clear(game, b, a)) continue;
    for (const [here, next] of [
      [a, b],
      [b, a],
    ] as const) {
      const id = key(here);
      const nextKey = key(next);
      const neighbors = links.get(id);
      if (neighbors) neighbors.push(nextKey);
      else links.set(id, [nextKey]);
    }
  }
  return (start: Point) => {
    const seen = new Set([key(start)]);
    for (const id of seen) for (const next of links.get(id) ?? []) seen.add(next);
    return seen;
  };
}

test("Danan retains walk-outs from the review poses with the live coach queue", () => {
  // Preserve the original 101-coach, 180-second stress fixture.
  checkQueue(false, 0, 1800);
});

test("Danan retains both approaches as the mixed fleet arrives in the first three minutes", () => {
  checkQueue(true, 0, 1800);
});

test("Danan retains both approaches through the mixed fleet's four-coach queue", () => {
  // Replay the same road users from zero so this can run independently.
  // The second window must include a four-coach peak.
  checkQueue(true, 1800, 3600);
});

test("an inbound queue leaves the west crossings free and restarts after the lead coach clears", () => {
  const tracks = ["32", "D520"].map(
    (number) =>
      site.routes.find((r) => r.line.number === number && r.calls.some((c) => c.id === "south"))!,
  );
  const fleet = new Fleet(tracks, [], [], () => 1);
  const [leader, follower] = fleet.buses;
  const stops = tracks.map((track) => track.calls.find((c) => c.id === "south")!.s);
  for (const [i, bus] of fleet.buses.entries()) {
    bus.previous = bus.s = stops[i]! - (i === 0 ? 106 : 154);
    bus.next = bus.track.calls.findIndex((c) => c.id === "south");
    bus.speed = i === 0 ? 0 : 6;
    bus.pose = coachPose(bus.track, bus.s, bus.scale);
  }
  const p = coachPose(leader!.track, stops[0]! - 98, 1);
  const walker = playerBody({ ...p, yaw: 0 }, p.y, false);
  for (let tick = 0; tick < 100; tick++) fleet.advance(0.1, [walker]);
  expect(leader!.s).toBeLessThan(stops[0]! - 103);
  expect(follower!.s).toBeGreaterThan(stops[1]! - 145);
  expect(follower!.s).toBeLessThan(stops[1]! - 134);
  expect(follower!.speed).toBeLessThan(0.1);
  for (let tick = 0; tick < 240; tick++) {
    fleet.advance(0.1);
    if (leader!.s < stops[0]! - 89.6) expect(follower!.s).toBeLessThan(stops[1]! - 134);
  }
  expect(follower!.s).toBeGreaterThan(stops[1]! - 89);
});

function checkQueue(mixed: boolean, first: number, last: number) {
  const game = terminal();
  const roadUsers = () => [
    carBody(game.car.x, game.car.z, game.car.yaw),
    playerBody({ x: -795, z: -510, yaw: 0 }, 0, false),
  ];
  const fleet = mixed
    ? new Fleet(site.routes, roadUsers(), streetLanes())
    : new Fleet(site.routes, roadUsers(), [], fullService);
  expect(fleet.buses).toHaveLength(mixed ? 91 : 101);
  expect(fleet.cars).toHaveLength(mixed ? 20 : 0);
  game.busAt = mixed
    ? (x, z, radius, height) => fleet.blocksPoint(x, z, radius, height)
    : (x, z, radius, height) =>
        fleet
          .nearby(x, z, 7 + radius)
          .some(
            (bus) =>
              !bus.away &&
              coachGap(bus, x, terrainHeight(x, z) + height, z, radius, height > 0) < 0,
          );
  const attached = starts.map((p) => nodes.filter((q) => distance(p, q) < 7));
  let peak = 0;
  let treePoseOccupied = false;
  for (let tick = 0; tick <= last; tick++) {
    if (tick >= first && tick % 5 === 0) {
      peak = Math.max(
        peak,
        fleet.buses.filter(
          ({ away, pose }) =>
            !away && pose.x > -811 && pose.x < -727 && pose.z > -575 && pose.z < -509,
        ).length,
      );
      const reachable = pathsFrom(game);
      const fromWest = reachable(dananWestApproach);
      const fromGate = reachable(dananGateApproach);
      for (const p of approaches) {
        expect(fromWest.has(key(p)), `${tick / 10}s west to ${key(p)}`).toBe(true);
        expect(fromGate.has(key(p)), `${tick / 10}s gate to ${key(p)}`).toBe(true);
      }
      for (const [i, p] of starts.entries()) {
        if (game.solid(p.x, p.z, 0.34)) {
          if (i === 2) treePoseOccupied = true;
          continue;
        }
        const escape = attached[i]!.some((q) => fromWest.has(key(q)) && clear(game, p, q, true));
        expect(escape, `${tick / 10}s walk-out from ${key(p)}`).toBe(true);
      }
    }
    fleet.advance(0.1, roadUsers);
  }
  if (!mixed || first > 0) expect(peak).toBeGreaterThanOrEqual(4);
  expect(treePoseOccupied).toBe(true);
}
