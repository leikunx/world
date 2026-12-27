import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { coastalColleges } from "../src/pages/home/college-coast";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, distance, type Point } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import {
  mingpeiDescent,
  sportsApproach,
  sportsName,
  sportsStairStarts,
  sportsVisit,
} from "../src/pages/home/sports-front";
import { sportsHalls } from "../src/pages/home/sports-halls";
import { walkClear } from "../src/pages/home/walking-route";

const gym = { x: -1140, z: -234, yaw: -0.42, key: "b380564" };
const pool = { x: -1240, z: -150, yaw: Math.PI / 2 - 0.54, key: "b380561" };
const dt = 1 / 60;

function point(site: typeof gym, u: number, v: number) {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  return { x: site.x + u * c + v * s, z: site.z - u * s + v * c };
}

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.sign = () => {};
  sportsHalls(campus);
  coastalColleges(campus);
  return game;
}

function walk(game: Game, to: Point, key: string) {
  const heights = [game.height];
  for (let i = 0; i < 950 && distance(game.player, to) > 0.09; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    const before = game.height;
    game.tick(dt, 0, Math.min(1, distance(game.player, to) * 2.6), false, false);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
    expect(sportsApproach(game.player.x, game.player.z)).toBe(key);
    expect(Math.abs(game.height - before)).toBeLessThan(0.245);
    if (Math.abs(game.height - before) > 0.05) heights.push(game.height);
  }
  expect(distance(game.player, to)).toBeLessThan(0.1);
  return heights;
}

test.each([false, true])(
  "sports poses approach the named stairs and return to grade · high %s",
  (high) => {
    const game = district(high);
    for (const [site, name, toe, top, obstruction, minimumRise] of [
      [gym, "明培体育馆", point(gym, 14.4, 26.36), mingpeiDescent[0], point(gym, 14.4, 14.6), 4.5],
      [
        pool,
        "王清明游泳馆",
        point(pool, 0, 16.79),
        point(pool, 0, 12.94),
        point(pool, 0, 11.84),
        0.85,
      ],
    ] as const) {
      const [start, heading, pitch] = sportsStairStarts[name]!;
      const stop = sportsVisit(site.key)!;
      expect(sportsName(site.key)).toBe(name);
      expect(stop.walk).toEqual([start.x, start.z]);
      expect(stop.pitch).toBe(pitch);
      const aim = Math.atan2(stop.look[0]! - start.x, start.z - stop.look[1]!);
      expect(aim).toBeCloseTo(heading, 6);
      expect(Math.atan2(toe.x - start.x, start.z - toe.z)).toBeCloseTo(heading, 6);
      expect(walkClear(game, start, top, true)).toBe(true);
      expect(game.walkTo(start, heading, pitch)).toBe(true);
      expect(distance(game.player, start)).toBeLessThan(0.001);
      const ground = game.height;
      const up = walk(game, top, site.key);
      expect(up.length).toBeGreaterThan(site === gym ? 24 : 6);
      expect(game.height - ground).toBeGreaterThan(minimumRise);
      const height = game.height;
      expect(game.solid(obstruction.x, obstruction.z, 0.34)).toBe(true);
      if (site === gym) {
        // Between the wall posts and advertising fascia there is a cross-platform route.
        const inside = point(gym, 14.4, 17.3);
        const opposite = point(gym, -14.4, 17.3);
        walk(game, inside, site.key);
        walk(game, opposite, site.key);
        walk(game, inside, site.key);
        walk(game, top, site.key);
        expect(game.height).toBeCloseTo(height, 5);
      }
      const down = walk(game, start, site.key);
      expect(down.length).toBeGreaterThan(site === gym ? 24 : 6);
      expect(game.height).toBeCloseTo(ground, 2);
    }
    for (const behind of [point(gym, 0, -19), point(pool, 0, -14), point(gym, 0, 36)])
      expect(sportsApproach(behind.x, behind.z)).toBeUndefined();
    expect(sportsVisit("p419424")).toBeUndefined(); // Separate AED record.
  },
);

test("the Mingpei top pose looks out over both red flights at desktop and portrait widths", () => {
  const game = district(true);
  const [start, yaw, pitch] = mingpeiDescent;
  expect(game.walkTo(start, yaw, pitch)).toBe(true);
  expect(distance(game.player, start)).toBeLessThan(0.001);
  expect(game.footSupport).toBeDefined();
  for (const aspect of [1360 / 800, 390 / 844]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
    camera.updateMatrixWorld();
    expect(camera.getWorldDirection(new Vector3()).y).toBeLessThan(-0.1);
    expect(camera.position.y).toBeGreaterThan(game.height + 1.65);
    for (const where of [point(gym, 14.4, 19.2), point(gym, 14.4, 22.9), point(gym, 14.4, 26.16)]) {
      const y = game.walks?.sample(where.x, where.z)?.y ?? terrainHeight(where.x, where.z);
      const projected = new Vector3(where.x, y + 0.02, where.z).project(camera);
      expect(Math.max(Math.abs(projected.x), Math.abs(projected.y))).toBeLessThan(0.88);
    }
    const ankle = new Vector3(start.x, game.height + 0.12, start.z).project(camera);
    expect(ankle.y).toBeGreaterThan(-0.88);
  }
});
