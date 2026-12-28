import { expect, test } from "bun:test";
import { CanvasTexture, MeshLambertMaterial, Scene } from "three";
import {
  crossesDananBusYard,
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
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture } from "../src/pages/home/transit-platform";
import { walkClear } from "../src/pages/home/walking-route";

const site = transitNetwork();
const south = site.stops.get("south")!;

const key = (p: Point) => `${p.x},${p.z}`;
const paths = dananPedestrianPaths.map((line) => line.map(([x, z]) => ({ x, z })));
const legs = paths.flatMap((line) => line.slice(1).map((p, i) => [line[i]!, p] as const));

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

test("Danan walking lines clear the empty terminal and retain both ends of the bus yard", () => {
  const game = terminal();
  for (const [a, b] of legs) {
    expect(clear(game, a, b), `${key(a)} to ${key(b)}`).toBe(true);
    expect(clear(game, b, a), `${key(b)} to ${key(a)}`).toBe(true);
  }
  expect(crossesDananBusYard({ x: -758.5, z: -529 }, { x: -758.5, z: -523 })).toBe(true);
  expect(crossesDananBusYard(dananWestApproach, { x: -794, z: -544 })).toBe(false);
  expect(crossesDananBusYard({ x: -756, z: -520 }, dananGateApproach)).toBe(false);
  expect(dananRailBlocks(-752, -532.5, 0.34)).toBe(true);
  for (const p of [dananWaitingPoint, dananInsideWaitingPoint]) {
    expect(distance(p, south)).toBeLessThan(6.4);
    expect(game.solid(p.x, p.z, 0.72)).toBe(false);
  }
});
