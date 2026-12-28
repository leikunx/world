import { expect, test } from "bun:test";
import { Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { distance, Game, type Point } from "../src/pages/home/game";

const footRadius = 0.34;
// Scene positions and heights from the graded Siming model.
const rim = { x: 1395.48596, z: 415.35599 };
const courtBase = 7.32;
const rimTop = 6.888;
const arts = facade(1558.55, 616.45, 4.3572720673);
const court = facade(1547.15, 468.9, -0.51);
const redWall = facade(1475.45, 412.05, -2.0835001536);

function facade(x: number, z: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    yaw,
    world(u: number, v: number) {
      return { x: x + c * u + s * v, z: z - s * u + c * v };
    },
    depth(p: Point) {
      return (p.x - x) * s + (p.z - z) * c;
    },
    along(p: Point) {
      return (p.x - x) * c - (p.z - z) * s;
    },
  };
}

function stand(game: Game, p: Point, yaw: number) {
  game.reset();
  game.player = { ...p, yaw };
  game.view = yaw;
  game.manualView = 30;
}

function move(game: Game, dt: number, seconds: number, sprint: boolean, forward = 1) {
  let walk = true;
  const relocations = game.relocations;
  for (let elapsed = 0; elapsed < seconds; elapsed += dt) {
    game.tick(dt, 0, forward, sprint, false);
    walk &&= game.walkingOnGround;
  }
  expect(walk).toBe(true);
  expect(game.relocations).toBe(relocations);
}

for (const high of [false, true]) {
  test(`Haiyun east planting beds stop foot movement and keep the real gap · high=${high}`, () => {
    const game = new Game();
    buildings(new Campus(new Scene(), game, high));
    const dt = high ? 1 / 60 : 1 / 24;
    const rimContact = game.obstacles.find((part) => distance(part, rim) < 0.002);
    expect(rimContact?.wallTop).toBeCloseTo(rimTop, 3);
    expect(game.solid(rim.x, rim.z, footRadius)).toBe(true);
    const arrival = { x: 1392.47, z: 411.7 };
    for (const sprint of [false, true]) {
      stand(game, arrival, 2.3933764965);
      move(game, dt, 1.23, sprint);
      expect(game.player.x).toBeLessThan(1395);
      expect(distance(game.player, arrival)).toBeGreaterThan(2.5);
      move(game, dt, 1.3, sprint, -1);
      expect(game.player.x).toBeLessThan(arrival.x);

      const redGap = redWall.world(0, 2.5);
      stand(game, redGap, -redWall.yaw);
      move(game, dt, 1.5, sprint);
      expect(redWall.depth(game.player)).toBeGreaterThanOrEqual(footRadius - 0.001);
      expect(redWall.depth(game.player)).toBeLessThan(0.42);
    }
    const saved = game.snapshot();
    game.restore({ ...saved, player: { ...rim, yaw: 2.3933764965 }, visited: [0, 3, 8] });
    expect(distance(game.player, rim)).toBeLessThan(2);
    expect(game.solid(game.player.x, game.player.z, footRadius)).toBe(false);
    expect(game.walkingOnGround).toBe(true);
    expect([...game.visited]).toEqual([0, 3, 8]);
  });

  test(`Haiyun east arts centre treads remain continuous up to the closed glass · high=${high}`, () => {
    const game = new Game();
    buildings(new Campus(new Scene(), game, high));
    const dt = high ? 1 / 60 : 1 / 24;
    for (const [v, height] of [
      [4, 7.8675],
      [1.72, 7.9665],
      [1.43, 8.0675],
      [1.17, 8.1685],
    ]) {
      const p = arts.world(0, v!);
      expect(game.walks?.sample(p.x, p.z)?.y).toBeCloseTo(height!, 3);
    }
    for (const sprint of [false, true]) {
      stand(game, arts.world(0, 9), -arts.yaw);
      move(game, dt, 4, sprint);
      expect(arts.depth(game.player)).toBeGreaterThanOrEqual(1.039);
      expect(arts.depth(game.player)).toBeLessThan(1.13);
      expect(game.footSupport?.floor).toBe(0);
      expect(game.height).toBeCloseTo(8.1685, 3);
      expect(game.speed).toBe(0);
      move(game, dt, 2, sprint, -1);
      expect(arts.depth(game.player)).toBeGreaterThan(7.22);
      expect(game.footSupport).toBeUndefined();
    }
  });

  test(`Haiyun east basketball slab joins the grass and the existing posts block foot travel · high=${high}`, () => {
    const game = new Game();
    buildings(new Campus(new Scene(), game, high));
    const dt = high ? 1 / 60 : 1 / 24;
    for (const sprint of [false, true]) {
      for (const side of [-1, 1]) {
        stand(game, court.world(side * 16.5, 0), side * (-Math.PI / 2) - court.yaw);
        let crossed = false;
        let maxRise = 0;
        let stable = true;
        for (let i = 0; i < 12 / dt && court.along(game.player) * side > -16; i++) {
          const old = game.height;
          game.tick(dt, 0, 1, sprint, false);
          stable &&= game.walkingOnGround;
          maxRise = Math.max(maxRise, Math.abs(game.height - old));
          if (Math.abs(court.along(game.player)) < 10) {
            crossed = true;
            stable &&= game.footSupport?.floor === 0 && Math.abs(game.height - courtBase) < 0.001;
          }
        }
        expect(crossed && stable).toBe(true);
        expect(court.along(game.player) * side).toBeLessThanOrEqual(-16);
        expect(maxRise).toBeLessThan(0.245);
        expect(game.footSupport).toBeUndefined();

        const post = court.world(0, 14.7 * side);
        stand(game, court.world(0, 10.5 * side), (side > 0 ? Math.PI : 0) - court.yaw);
        move(game, dt, 2, sprint);
        expect(court.depth(game.player) * side).toBeLessThan(14.7);
        expect(distance(game.player, post)).toBeGreaterThan(footRadius);
        expect(distance(game.player, post)).toBeLessThan(0.58);
        expect(game.height).toBeCloseTo(courtBase, 3);
      }
    }
  });
}
