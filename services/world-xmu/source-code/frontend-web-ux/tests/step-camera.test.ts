import { expect, test } from "bun:test";
import { Scene } from "three";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, north, west } from "../src/pages/home/arts/frame";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import {
  stairCameraHeight,
  walks,
  type Floor,
  type WalkSurfaces,
} from "../src/pages/home/walk-surfaces";

function campus() {
  const c = new Campus(new Scene(), new Game());
  c.sign = () => {};
  return c;
}

function sample(surfaces: WalkSurfaces, { x, z }: Point, floor: Floor) {
  const support = surfaces.sample(x, z, floor);
  if (!support) throw Error(`Missing floor ${floor} support at ${x}, ${z}`);
  return { support, camera: stairCameraHeight(support, x, z) };
}

function checkNosing(at: (distance: number) => number, position: number) {
  const rise = at(position + 0.001) - at(position - 0.001);
  expect(rise).toBeGreaterThan(0);
  expect(rise).toBeLessThanOrEqual(0.002);
}

test("stair camera follows the rotated axis from lower to upper landing while feet stay on the tread", () => {
  const c = campus();
  c.place(30, 40, 0.69);
  const surfaces = walks(c);
  surfaces.flight(c, 1, 2, 2, 0.32, 4, 12, 0.18, 1);
  const at = (u: number, d: number) => sample(surfaces, c.project(u, 2 - d), 1);
  for (const [distance, height] of [
    [0, 11.28],
    [0.08, 11.325],
    [0.16, 11.37],
    [0.24, 11.415],
    [0.32, 11.46],
    [0.8, 11.73],
    [1.28, 12],
  ] as const) {
    expect(at(1, distance).camera).toBeCloseTo(height, 6);
    expect(at(1.6, distance).camera).toBeCloseTo(height, 6);
  }
  expect(at(1, 0.08).support.y).toBeCloseTo(11.46, 6);
  expect(at(1, 0.24).support.y).toBeCloseTo(11.46, 6);
  for (const edge of [0.32, 0.64, 0.96]) checkNosing((d) => at(1, d).camera, edge);
});

test("stair camera uses the actual depth of each irregular tread", () => {
  const c = campus();
  const surfaces = walks(c);
  surfaces.flight(c, 0, 1.76, 2, 0.31, 4, 6.8, 0.2, 1, undefined, [0.22, 0.77, 1.09, 1.76]);
  const at = (z: number) => sample(surfaces, c.project(0, z), 1);
  for (const [z, height] of [
    [1.76, 6],
    [1.425, 6.1],
    [1.09, 6.2],
    [0.93, 6.3],
    [0.77, 6.4],
    [0.495, 6.5],
    [0.22, 6.6],
    [0.11, 6.7],
    [0, 6.8],
  ] as const)
    expect(at(z).camera).toBeCloseTo(height, 6);
  for (const z of [1.09, 0.77, 0.22]) checkNosing((d) => at(z - d).camera, 0);
  expect(at(0.5).support.y).toBeCloseTo(6.6, 6);
});

test("the wide side of a flared stair stays below the centre line", () => {
  const c = campus();
  const surfaces = walks(c);
  surfaces.flight(c, 0, 0, 2, 0.32, 4, 20.8, 0.2, 1, { first: 0.56, flare: 0.28 });
  const at = (x: number) => sample(surfaces, c.project(x, -1.24), 1);
  const centre = at(0);
  const left = at(-1.71);
  const right = at(1.71);
  expect(centre.camera).toBeCloseTo(20.7, 6);
  expect(left.support.y).toBeCloseTo(20.2, 6);
  expect(left.camera).toBeLessThanOrEqual(left.support.y + 1e-8);
  expect(right.camera).toBeCloseTo(left.camera, 6);
});

test("the exterior stair camera rises to terrain but an interior flight uses its own height", () => {
  const c = campus();
  c.place(440, 395);
  const surfaces = walks(c);
  const p = c.project(0, -0.2);
  const ground = terrainHeight(p.x, p.z);
  surfaces.flight(c, 0, 0, 2, 0.4, 3, ground + 0.2, 0.2, 0);
  surfaces.flight(c, 0, 0, 2, 0.4, 3, ground + 0.2, 0.2, 2);
  const outside = sample(surfaces, p, 0);
  expect(outside.support.y).toBe(ground);
  expect(outside.camera).toBeCloseTo(ground, 6);
  const inside = sample(surfaces, p, 2);
  expect(inside.support.y).toBeCloseTo(ground - 0.2, 6);
  expect(inside.camera).toBeCloseTo(ground - 0.3, 6);
});

test("a half-storey landing and continuous slope retain their support heights", () => {
  const c = campus();
  const surfaces = walks(c);
  surfaces.landing(c, 0, 0, 1, 1, 16.25, 3, true);
  surfaces.slope(c, 0, 4, 2, 2, 13, 0.4, 2);
  const landing = sample(surfaces, c.project(0, 0), 3);
  expect(landing.camera).toBe(16.25);
  const ramp = sample(surfaces, c.project(0, 3.5), 2);
  expect(ramp.camera).toBe(ramp.support.y);
  expect(ramp.camera).toBeCloseTo(12.9, 6);
});

test("the archived 32-tread straight stair retains continuous camera height", () => {
  const c = campus();
  const toe = frame(west, -21.516, 0, -Math.PI / 2);
  c.place(toe.x, toe.z, toe.yaw);
  const surfaces = walks(c);
  surfaces.flight(c, 0, 0, 13.71, 0.312, 32, 22.28, 0.165);
  for (const tread of [0, 12, 31]) {
    for (const fraction of [0.25, 0.75]) {
      const p = frame(west, -21.516 + (tread + fraction) * 0.312, 0);
      const ground = terrainHeight(p.x, p.z);
      const { support, camera } = sample(surfaces, p, 0);
      expect(support.deck.count).toBe(32);
      expect(support.y).toBeCloseTo(Math.max(ground, 17 + (tread + 1) * 0.165), 6);
      expect(camera).toBeCloseTo(Math.max(ground, 17 + (tread + fraction) * 0.165), 6);
    }
  }
});

// Fixed SIM-1 measurements from the west court plan. Keep the probe geometry
// independent of the rendered bands and the collision registration.
const arc = (radius: number, angle: number): Point => ({
  x: 458 + radius * Math.sin(angle),
  z: 380.1 + radius * Math.cos(angle),
});
const lanes = [-0.75, -0.36, -0.04] as const;
const arcRuns = [
  { toe: 25.05, base: 17, count: 18 },
  { toe: 17.55, base: 19.97, count: 14 },
] as const;
const arcRise = 0.165;
const arcRun = 0.25;

test("Arts western arcs retain all 18 + 14 treads across the left, middle and right lanes", () => {
  const c = campus();
  artsBuildings(c);
  const surfaces = walks(c);
  for (const { toe, base, count } of arcRuns) {
    for (const angle of lanes) {
      for (let tread = 0; tread < count; tread++) {
        for (const fraction of [0.25, 0.75]) {
          const p = arc(toe - (tread + fraction) * arcRun, angle);
          const { support, camera } = sample(surfaces, p, 0);
          const ground = terrainHeight(p.x, p.z);
          expect(support.floor).toBe(0);
          expect(support.deck.count).toBe(count);
          expect(support.y).toBeCloseTo(Math.max(ground, base + (tread + 1) * arcRise), 6);
          expect(camera).toBeCloseTo(Math.max(ground, base + (tread + fraction) * arcRise), 6);
        }
      }
    }
  }
  for (const angle of lanes) {
    for (const radius of [20.54, 19.05, 17.56]) {
      const p = arc(radius, angle);
      const { support, camera } = sample(surfaces, p, 0);
      expect(support.floor).toBe(0);
      expect(support.deck.count).toBe(0);
      expect(camera).toBeCloseTo(Math.max(terrainHeight(p.x, p.z), 19.97), 6);
    }
  }
});

test("Arts western arc camera stays continuous uphill, downhill and across the half landing", () => {
  const c = campus();
  artsBuildings(c);
  const { game } = c;
  const start = arc(24.925, lanes[1]);
  expect(game.walkTo(start, -lanes[1])).toBe(true);
  expect(distance(game.player, start)).toBeLessThan(0.001);

  function move(p: Point, treadCount?: number) {
    for (let tick = 0; tick < 900 && distance(game.player, p) > 0.015; tick++) {
      const before = { ...game.player };
      const height = game.walkCameraHeight();
      const ground = terrainHeight(before.x, before.z);
      game.view = Math.atan2(p.x - before.x, before.z - p.z);
      game.tick(1 / 60, 0, Math.min(1, distance(before, p) * 3), false, false);
      const { x, z } = game.player;
      const support = game.footSupport;
      expect(support?.floor).toBe(0);
      if (treadCount !== undefined) expect(support?.deck.count).toBe(treadCount);
      const rise = (distance(before, game.player) * arcRise) / arcRun;
      const groundChange = Math.abs(terrainHeight(x, z) - ground);
      expect(Math.abs(game.walkCameraHeight() - height)).toBeLessThan(
        Math.max(rise, groundChange) + 0.00001,
      );
    }
    expect(distance(game.player, p)).toBeLessThanOrEqual(0.015);
  }

  function across(radius: number, treadCount: number) {
    move(arc(radius, lanes[1]));
    for (const lane of [lanes[0], lanes[2], lanes[1]]) {
      const from = Math.atan2(game.player.x - 458, game.player.z - 380.1);
      for (let i = 1; i <= 12; i++) {
        move(arc(radius, from + ((lane - from) * i) / 12), treadCount);
      }
    }
  }

  across(22.925, 18);
  across(19.05, 0);
  across(16.175, 14);
  move(arc(14.175, lanes[1]));
  expect(game.footSupport?.deck.count).toBe(14);
  move(arc(19.05, lanes[1]));
  expect(game.footSupport?.deck.count).toBe(0);
  move(start);
  expect(game.footSupport?.deck.count).toBe(18);
});

test("both halves of the Arts A wing stair have continuous camera height", () => {
  const c = campus();
  artsBuildings(c);
  const surfaces = walks(c);
  for (const [x, front, direction, bottom] of [
    [9.55, -9.16, -1, 22.28],
    [12.45, -12.41, 1, 24.2],
  ] as const) {
    for (const fraction of [0.25, 0.75]) {
      const p = frame(north, x, front + direction * fraction * 0.325);
      const { support, camera } = sample(surfaces, p, 2);
      expect(support.deck.count).toBe(10);
      expect(support.y).toBeCloseTo(bottom + 0.192, 6);
      expect(camera).toBeCloseTo(bottom + fraction * 0.192, 6);
    }
  }
});
