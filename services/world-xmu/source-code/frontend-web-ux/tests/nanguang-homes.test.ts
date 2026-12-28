import { expect, test } from "bun:test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { nanguangHomeAt, nanguangHomes, nanguangHomeVisit } from "../src/pages/home/nanguang-homes";
import { shopEntrance } from "../src/pages/home/public-places";
import { campusGame } from "./campus-fixture";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const plaza = { x: -489.05, z: -100.43 };
const trees = { x: -430.9, z: -39.81 };
const hillside = { x: -421.64, z: 23.83 };
const buffetAisle = { x: -553.708, z: -73.178 };
const point = ([x, z]: [number, number]) => ({ x, z });

function walk(game: Game, destination: Point, entrance?: Point, pitch?: number) {
  const guide = new WalkingGuide(game, { ...destination, entrance, pitch }, true);
  const relocation = game.relocations;
  const floors = new Set([game.footSupport?.floor ?? 0]);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 3000 && guide.following && distance(game.player, destination) >= 0.4; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      floors.add(game.footSupport?.floor ?? 0);
      if (i % 5 === 0) guide.update();
    }
    expect(distance(game.player, destination)).toBeLessThan(0.4);
    expect(game.footSupport?.floor ?? 0).toBe(0);
    expect(game.relocations).toBe(relocation);
    return floors;
  } finally {
    guide.dispose();
  }
}

test("the five campus numbers have distinct exterior stops and do not claim the bank entrance", () => {
  expect(nanguangHomes.map(({ name }) => name)).toEqual([
    "南光四",
    "南光五",
    "南光六",
    "南光七",
    "南光八",
  ]);
  const bank = shopEntrance("p389957")!;
  expect(nanguangHomeVisit("p389957")).toBeUndefined();
  expect(nanguangHomeAt(...bank.walk)).toBeUndefined();
  expect(nanguangHomeAt(-445.1, -68.4)).toBeUndefined();
  for (const home of nanguangHomes) {
    expect(nanguangHomeVisit(home.key)).toBe(home);
    expect(nanguangHomeAt(...home.walk)).toBe(home.key);
    expect(home.access.hint).toContain("楼外");
    for (const other of nanguangHomes) {
      if (other !== home) expect(distance(point(home.walk), point(other.walk))).toBeGreaterThan(6);
    }
  }
  const six = nanguangHomeVisit("b382456")!;
  expect(distance(point(bank.walk), point(six.walk))).toBeGreaterThan(15);
});

for (const high of [false, true]) {
  test(`the five exteriors are reachable and 南光七 keeps the buffet walk at ${high ? "high" : "low"} quality`, () => {
    const game = campusGame(high);
    const origins = [trees, hillside, { x: -455.11, z: -111.43 }, plaza, { x: -502.65, z: -90.99 }];
    for (const [index, home] of nanguangHomes.entries()) {
      const stop = point(home.walk);
      const look = point(home.look);
      expect(game.solid(stop.x, stop.z, 0.6)).toBe(false);
      expect(game.walkTo(origins[index]!, 0)).toBe(true);
      walk(game, stop, look, home.pitch);
      expect(nanguangHomeAt(game.player.x, game.player.z)).toBe(home.key);
      game.faceArrival(look, 0, home.pitch);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      const heading = Math.atan2(look.x - game.player.x, game.player.z - look.z);
      expect(Math.cos(game.view - heading)).toBeCloseTo(1, 3);
    }
    const seven = nanguangHomeVisit("b382458")!;
    expect(game.teleport(buffetAisle, 0, undefined, 2)).toBe(true);
    expect(game.footSupport?.floor).toBe(2);
    const floors = walk(game, point(seven.walk), point(seven.look), seven.pitch);
    expect([...floors]).toEqual([2, 1, 0]);
    game.faceArrival(point(seven.look), 0, seven.pitch);
    for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
    const relocation = game.relocations;
    let gallery = false;
    for (let i = 0; i < 150 && !gallery; i++) {
      game.tick(dt, 0, 1, false, false);
      const { x, z } = game.player;
      const support = game.footSupport;
      gallery = support?.floor === 1 && game.walks?.roomAt(x, z, support.y)?.openAir === true;
    }
    expect(gallery).toBe(true);
    expect(nanguangHomeAt(game.player.x, game.player.z)).toBe(seven.key);
    walk(game, plaza);
    expect(game.relocations).toBe(relocation);
  });
}
