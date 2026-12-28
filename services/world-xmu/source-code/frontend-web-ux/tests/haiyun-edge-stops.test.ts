import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import {
  Game,
  angleDiff,
  distance,
  groundLevel,
  type Point,
  type WalkTarget,
} from "../src/pages/home/game";
import { edgeDistance, inside, map, span } from "../src/pages/home/geography";
import { haiyunEdgeStop } from "../src/pages/home/haiyun-edge-stops";
import { frameAt } from "../src/pages/home/lot-kit";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

// The heights and positions are sight marks on the reviewed model. The two
// eastmost origins put the former X=1520 cut between the start and the stop.
const cases = [
  [693346273, 1497.2, 437.8, 1508.504, 444.236, 8.95],
  [693346274, 1465.6, 477.2, 1473.746, 462.852, 8.83],
  [693346275, 1464, 407.9, 1475.45, 412.05, 9.15],
  [693346276, 1405.5, 401.5, 1417.95, 397.15, 9],
  [693346277, 1383.8, 410.3, 1396.73, 411.42, 8.75],
  [693346280, 1515.8, 482.9, 1540.51, 480.77, 10.59],
  [1289670438, 1515.8, 610.4, 1557.959, 616.231, 9.42],
] as const;
const dt = 1 / 60;
const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

function loadDistrict(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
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
  const game = new Game();
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Register the normal scene geometry and walk surfaces.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function followRoute(
  game: Game,
  target: Point & Pick<WalkTarget, "outlineCenter" | "pitch">,
  sprint: boolean,
  key: string,
) {
  const route = new WalkingGuide(game, target, true);
  const relocations = game.relocations;
  for (let i = 0; i < 900 && route.state === "planning"; i++) route.update();
  expect(route.state, key).toBe("ready");
  route.toggleFollow();
  for (let i = 0; i < 900 && distance(game.player, target) >= 0.4; i++) {
    route.update();
    const input = route.steer(0, 1, dt, false) ?? { x: 0, y: 1 };
    const height = game.height;
    game.tick(dt, input.x, input.y, sprint, false);
    expect(game.walkingOnGround, key).toBe(true);
    expect(Math.abs(game.height - height), key).toBeLessThan(0.05);
  }
  expect(distance(game.player, target), key).toBeLessThan(0.4);
  if (target.outlineCenter) game.faceArrival(target.outlineCenter, 0, target.pitch ?? 0);
  const at = { ...game.player };
  for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, at), key).toBeLessThan(0.04);
  expect(game.relocations, key).toBe(relocations);
  expect(game.walkingOnGround, key).toBe(true);
  if (target.outlineCenter) {
    expect(
      Math.abs(angleDiff(game.view, bearing(game.player, target.outlineCenter))),
      key,
    ).toBeLessThan(0.02);
  }
}

test("east Haiyun uses stable way keys for exterior viewing stops", () => {
  for (const [way] of cases) expect(haiyunEdgeStop(`osm-${way}`)).toBeDefined();
  for (const key of ["46280", "seaside-E01", "osm-693346278", "osm-693346279", "constructor"])
    expect(haiyunEdgeStop(key)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`east Haiyun guided visits and return stay on dry ground (${high ? "high" : "low"})`, () => {
    const game = loadDistrict(high);
    for (const [way, startX, startZ, sightX, sightZ, sightY] of cases) {
      const key = `osm-${way}`;
      const { walk, look, pitch } = haiyunEdgeStop(key)!;
      const start = { x: startX, z: startZ };
      const model = map.buildings.find(([id]) => id === way)![2];
      const heading = bearing(walk, look);
      const forward = { x: walk.x + Math.sin(heading) * 2.4, z: walk.z - Math.cos(heading) * 2.4 };
      const side = { x: walk.x + Math.cos(heading) * 1.2, z: walk.z + Math.sin(heading) * 1.2 };
      const { x, z } = span(model);
      // The rendered basketball slab differs from its archived outline.
      const court = frameAt(x, z, -0.51);
      const limit =
        way === 693346280
          ? [court(-15, -19.5), court(15, -19.5), court(15, 19.5), court(-15, 19.5)]
          : model;
      for (const point of [walk, forward, side]) {
        expect(inside(limit, point.x, point.z), key).toBe(false);
        expect(edgeDistance(limit, point.x, point.z), key).toBeGreaterThan(0.58);
        expect(walkClear(game, walk, point, false, false, 0.72), key).toBe(true);
      }
      expect(game.walkTo(walk, heading, pitch), key).toBe(true);
      expect(distance(game.player, walk), key).toBeLessThan(0.001);
      expect(game.footSupport, key).toBeUndefined();
      expect(game.height, key).toBeCloseTo(groundLevel(walk.x, walk.z), 5);
      expect(game.walkTo(start, bearing(start, walk)), key).toBe(true);
      expect(distance(game.player, start), key).toBeLessThan(0.001);
      followRoute(game, { ...walk, outlineCenter: look, pitch }, high, key);
      for (const [aspect, firstPerson] of [
        [868 / 512, false],
        [390 / 844, false],
        [390 / 844, true],
      ] as const) {
        game.firstPerson = firstPerson;
        const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
        follow(game, camera, chaseState({ matches: false }), dt);
        camera.updateMatrixWorld();
        const image = new Vector3(sightX, sightY, sightZ).project(camera);
        expect(Math.abs(image.x), key).toBeLessThan(0.5);
        expect(Math.abs(image.y), key).toBeLessThan(0.5);
        expect(Math.abs(image.z), key).toBeLessThan(1);
        const footY = groundLevel(camera.position.x, camera.position.z);
        expect(camera.position.y, key).toBeGreaterThan(footY + 0.5);
        expect(game.closeCamera, key).toBe(false);
      }
      game.firstPerson = false;
      followRoute(game, start, !high, key);
    }
  });
}
