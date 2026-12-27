import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Game, distance, type Point } from "../src/pages/home/game";
import { distanceToSegment, type Pair } from "../src/pages/home/geography";
import { qunxianPassage } from "../src/pages/home/qunxian-passage";
import { worldSections } from "../src/pages/home/scenery";
import { transitNetwork } from "../src/pages/home/transit-path";
import { beside, furniture, platformBase, waitingPoint } from "../src/pages/home/transit-platform";
import { walkClear } from "../src/pages/home/walking-route";
import {
  westVillageCrossingAhead,
  westVillageCrossings,
  westVillagePedestrianPaths,
  westVillageRoadExposure,
} from "../src/pages/home/west-village-pedestrian";

const asPoint = ([x, z]: Pair) => ({ x, z });
const network = transitNetwork();
const stop = network.stops.get("westBack")!;
const westVillageStopApproach = waitingPoint(stop);

function loadDistrict(high: boolean) {
  const game = new Game();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  class Canvas {
    width = 1;
    height = 1;
    getContext() {
      return context;
    }
  }
  const globals = {
    document: { createElement: () => new Canvas() },
    HTMLCanvasElement: Canvas,
  };
  const keys = Object.keys(globals) as Array<keyof typeof globals>;
  const previous = keys.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
  for (const key of keys)
    Object.defineProperty(globalThis, key, { value: globals[key], configurable: true });
  try {
    const canvas = new Canvas() as unknown as HTMLCanvasElement;
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the terrain, road furniture, bridge approaches, and campus walls.
    }
  } finally {
    keys.forEach((key, i) => {
      const saved = previous[i];
      if (saved) Object.defineProperty(globalThis, key, saved);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  for (const platform of network.stops.values()) game.obstacles.push(...furniture(platform));
  const { y, slope } = platformBase(stop);
  game.kerbHeight = (x, z) => {
    const u = (x - stop.x) * stop.dx + (z - stop.z) * stop.dz;
    const v = (z - stop.z) * stop.dx - (x - stop.x) * stop.dz;
    if (Math.abs(u) <= 4.19 && Math.abs(v) <= 1.28) return y + slope * u;
  };
  return game;
}

function walk(game: Game, path: Point[]) {
  const dt = 1 / 60;
  game.player = { ...path[0]!, yaw: 0 };
  game.speed = 0;
  const relocations = game.relocations;
  let next = 1;
  for (let frame = 0; frame < 7200 && next < path.length; frame++) {
    const aim = path[next]!;
    const p = game.player;
    game.view = Math.atan2(aim.x - p.x, p.z - aim.z);
    game.tick(dt, 0, 1, true, false);
    if (distance(game.player, aim) <= 0.3) next++;
  }
  expect(next, `Stopped at ${game.player.x}, ${game.player.z}`).toBe(path.length);
  expect(game.relocations).toBe(relocations);
}

test("West Village counts travel lanes and identifies crossings in both directions", () => {
  const [south, north] = westVillagePedestrianPaths;
  expect(asPoint(south![0]!)).toEqual(qunxianPassage[2]!);
  expect(asPoint(south!.at(-1)!)).toEqual(westVillageStopApproach.point);
  expect(asPoint(north![0]!)).toEqual(westVillageStopApproach.point);

  for (const line of westVillagePedestrianPaths) {
    for (let i = 1; i < line.length; i++) {
      const a = asPoint(line[i - 1]!);
      const b = asPoint(line[i]!);
      const exposure = westVillageRoadExposure(a, b);
      expect(exposure).toBeCloseTo(westVillageRoadExposure(b, a), 5);
      if (!westVillageCrossings.some(([start, end]) => start === line[i - 1] && end === line[i])) {
        expect(exposure).toBe(0);
        expect(westVillageCrossingAhead(a, b)).toBe(false);
        continue;
      }
      expect(exposure).toBeGreaterThan(4);
      expect(westVillageCrossingAhead(a, b)).toBe(true);
      expect(westVillageCrossingAhead(b, a)).toBe(true);
    }
  }

  const laneStart = { x: -1179.3, z: -348.8 };
  const laneEnd = { x: -1164.7, z: -481.3 };
  expect(westVillageRoadExposure(laneStart, laneEnd)).toBeGreaterThan(125);
  expect(westVillageCrossingAhead(laneStart, laneEnd)).toBe(false);
});

for (const high of [false, true]) {
  test(`West Village street edges and stop are walkable both ways (${high ? "high" : "low"} quality)`, () => {
    const game = loadDistrict(high);
    const { point, look, yaw } = westVillageStopApproach;
    expect(game.kerbHeight!(point.x, point.z)).toBeDefined();
    expect(game.solid(point.x, point.z, 0.72)).toBe(false);
    const rearPanel = beside(stop, 0, 0.9);
    expect(game.solid(rearPanel.x, rearPanel.z, 0.34)).toBe(true);
    expect(distance(look, point)).toBeLessThan(2.1);
    expect(Math.sin(yaw) * (look.x - point.x) - Math.cos(yaw) * (look.z - point.z)).toBeCloseTo(
      distance(look, point),
      6,
    );

    const coachLegs = network.routes.flatMap(({ points }) =>
      points.slice(1).flatMap((b, i) => {
        const a = points[i]!;
        if (
          a.raised ||
          b.raised ||
          Math.min(a.x, b.x) > -1136 ||
          Math.max(a.x, b.x) < -1475 ||
          Math.min(a.z, b.z) > -308 ||
          Math.max(a.z, b.z) < -771
        )
          return [];
        return [
          [
            [a.x, a.z],
            [b.x, b.z],
          ] as [Pair, Pair],
        ];
      }),
    );
    for (const line of westVillagePedestrianPaths) {
      const path = line.map(asPoint);
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!;
        const b = path[i]!;
        const hint = `${a.x}, ${a.z} to ${b.x}, ${b.z}`;
        expect(walkClear(game, a, b), hint).toBe(true);
        expect(walkClear(game, b, a), hint).toBe(true);
        const count = Math.ceil(distance(a, b) / 0.4);
        const crossing = westVillageCrossingAhead(a, b);
        for (let j = 0; j <= count; j++) {
          const x = a.x + ((b.x - a.x) * j) / count;
          const z = a.z + ((b.z - a.z) * j) / count;
          if (game.solid(x, z, 0.72)) throw Error(`Obstruction at ${x}, ${z}`);
          if (!crossing && coachLegs.some(([u, v]) => distanceToSegment(x, z, u, v) < 4.4))
            throw Error(`Roadside route enters coach track at ${x}, ${z}`);
        }
      }
      walk(game, path);
      walk(game, [...path].reverse());
    }
  }, 20000);
}
