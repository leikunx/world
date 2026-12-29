import { expect, test } from "bun:test";
import { distance, type Game, type Point } from "../src/pages/home/game";
import { type Pair, distanceToSegment } from "../src/pages/home/geography";
import { road, terrainHeight } from "../src/pages/home/relief";
import { transitNetwork } from "../src/pages/home/transit-path";
import { loadDistrict } from "./west-village-world";

const [southWest, northWest, west, east, northEast, southEast] = road(300926349).map(([x, z]) => ({
  x,
  z,
})) as [Point, Point, Point, Point, Point, Point];

// The OSM connections end in two coach lanes. These independent probes
// start on the approach pavements in dataset 136, beyond the first tread.
const approaches = [
  [{ x: -1160.47, z: -421.71 }, southEast, east],
  [{ x: -1151.24, z: -501.53 }, { x: -1151.418, z: -500.043 }, northEast, east],
  [{ x: -1188.39, z: -413.11 }, southWest, west],
  [{ x: -1179.87, z: -480.69 }, { x: -1180.074, z: -478.956 }, northWest, west],
];

function cross(g: Game, path: Point[]) {
  expect(g.walkTo(path[0]!, 0)).toBe(true);
  expect(distance(g.player, path[0]!)).toBeLessThan(0.1);
  expect(g.onBridge).toBe(false);
  const moves = g.relocations;
  let middle: ReturnType<Game["snapshot"]> | undefined;
  let deck = 0;
  let heightChange = 0,
    raised = 0;
  let dismounted = false;
  for (const aim of path.slice(1)) {
    let budget = 90 + Math.ceil(distance(g.player, aim) * 22);
    while (distance(g.player, aim) > 0.14 && --budget > 0) {
      const y = g.height;
      g.view = Math.atan2(aim.x - g.player.x, g.player.z - aim.z);
      g.tick(1 / 60, 0, 1, true, false);
      heightChange = Math.max(heightChange, Math.abs(g.height - y));
      if (g.onBridge) {
        if (dismounted) throw new Error("Left the bridge before the final tread");
        if (g.player.x > -1179 && g.player.x < -1162 && g.player.z > -456 && g.player.z < -448) {
          if (g.height - terrainHeight(g.player.x, g.player.z) < 3.9)
            throw new Error("At road level in the middle of the crossing");
          if (!middle) {
            middle = g.snapshot();
            deck = g.height;
            expect(middle.bridgeId).toBe(300926349);
          }
          raised++;
        }
      } else if (raised) dismounted = true;
    }
    expect(
      distance(g.player, aim),
      "Bridge approach stopped at " + g.player.x + ", " + g.player.z,
    ).toBeLessThan(0.15);
  }
  expect(raised).toBeGreaterThan(90);
  expect(g.onBridge).toBe(false);
  expect(dismounted).toBe(true);
  expect(heightChange).toBeLessThan(0.18);
  expect(g.relocations).toBe(moves);
  expect(g.walkingOnGround).toBe(true);
  g.restore(middle!);
  expect(g.onBridge).toBe(true);
  expect(g.height).toBeCloseTo(deck, 4);
}

for (const high of [false, true])
  test(
    "All four West Village approaches meet the pavement and stay above buses (" +
      (high ? "high" : "low") +
      ")",
    () => {
      const g = loadDistrict(high);
      for (const start of approaches.slice(0, 2))
        for (const exit of approaches.slice(2)) {
          const path = [...start, ...exit.slice().reverse()];
          cross(g, path);
          cross(g, path.reverse());
        }
      const below = { x: (west.x + east.x) / 2, z: (west.z + east.z) / 2 };
      expect(g.walkTo(below, 0)).toBe(true);
      g.restore(g.snapshot());
      expect(g.onBridge).toBe(false);
      expect(g.height).toBeCloseTo(terrainHeight(below.x, below.z), 1);
      expect(g.bridges!.sample(below.x, below.z)!.y - g.height).toBeGreaterThan(4);
    },
    20000,
  );

test("No approach projects a stair into a coach lane", () => {
  const lines = transitNetwork().routes.flatMap(({ points }) =>
    points.slice(1).flatMap((q, i) => {
      const p = points[i]!;
      if (
        p.raised ||
        q.raised ||
        Math.min(p.x, q.x) > -1120 ||
        Math.max(p.x, q.x) < -1210 ||
        Math.min(p.z, q.z) > -370 ||
        Math.max(p.z, q.z) < -530
      )
        return [];
      return [
        [
          [p.x, p.z],
          [q.x, q.z],
        ] as [Pair, Pair],
      ];
    }),
  );
  expect(lines.length).toBeGreaterThan(0);
  for (const line of approaches)
    for (const p of line) {
      expect(Math.min(...lines.map(([a, b]) => distanceToSegment(p.x, p.z, a, b)))).toBeGreaterThan(
        4.4,
      );
    }
});
