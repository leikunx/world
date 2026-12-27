import { expect, test } from "bun:test";
import { Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game, distance, groundLevel, type Point, type WalkTarget } from "../src/pages/home/game";
import { nanguangColleges } from "../src/pages/home/college-nanguang";
import { nanguang } from "../src/pages/home/nanguang";
import {
  lianxingApproachHint,
  lianxingPoint,
  lianxingStairFoot,
  lianxingStairStart,
  lianxingStairVisit,
  lianxingTurnHint,
} from "../src/pages/home/lianxing-approach";
import { WalkingGuide } from "../src/pages/home/walking-route";

const [stand, heading, pitch] = lianxingStairStart;
const { u, v, first, toe } = lianxingStairFoot;
const dt = 1 / 60;

function build(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.sign = () => {};
  buildings(campus);
  campus.lot = "";
  campus.base = undefined;
  campus.place();
  nanguang(campus);
  nanguangColleges(campus);
  return game;
}

function walk(game: Game, p: Point) {
  const lifts = [];
  for (let i = 0; i < 660 && distance(game.player, p) > 0.079; i++) {
    const before = game.height;
    game.view = Math.atan2(p.x - game.player.x, game.player.z - p.z);
    game.tick(dt, 0, Math.min(1, distance(game.player, p) * 2.7), false, false);
    const change = game.height - before;
    expect(Math.abs(change)).toBeLessThan(0.246);
    if (change > 0.055) lifts.push(change);
  }
  expect(distance(game.player, p)).toBeLessThan(0.081);
  return lifts;
}

function guidedArrival(game: Game, approach: Point, target: WalkTarget) {
  expect(game.walkTo(approach, heading, pitch)).toBe(true);
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 1000 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 1500 && distance(game.player, stand) >= 0.4 && guide.following; i++) {
    if (i % 6 === 0) guide.update();
    const move = guide.steer(0, 1, dt, false);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, false, false);
  }
  expect(distance(game.player, stand)).toBeLessThan(0.4);
  expect(game.footSupport).toBeUndefined();
  guide.dispose();
}

for (const [quality, high] of [
  ["高画质", true],
  ["低画质", false],
] as const) {
  test(`联兴楼从原评两侧到阶脚，再上首阶和五段楼梯（${quality}）`, () => {
    const game = build(high);
    expect(lianxingStairVisit.walk).toEqual([stand.x, stand.z]);
    expect(lianxingStairVisit.access.hint).toBe(lianxingApproachHint);
    expect(distance(stand, lianxingPoint(u, toe))).toBeCloseTo(0.92, 7);
    const [x, z] = lianxingStairVisit.look;
    expect(Math.cos(Math.atan2(x! - stand.x, stand.z - z!) - heading)).toBeCloseTo(1, 8);
    const place = searchPlaces("联兴楼外梯", "")[0]!;
    const target = walkTarget(place);
    expect(target.key).toBe("b382436");
    expect(distance(target, stand)).toBeLessThan(0.001);
    expect(target.entrance).toEqual({ x: x!, z: z! });
    expect(target.pitch).toBe(pitch);
    expect(target.arrivalHint).toBe(lianxingApproachHint);
    guidedArrival(game, { x: -580.39, z: 44.03 }, target);
    guidedArrival(game, { x: -594.25, z: 49.28 }, target);
    game.faceArrival(target.entrance!, 0, target.pitch ?? 0);
    for (let i = 0; i < 120; i++) game.tick(dt, 0, 0, false, false);
    const before = game.height;
    const approachView = Math.atan2(x! - game.player.x, game.player.z - z!);
    expect(Math.cos(game.view - approachView)).toBeCloseTo(1, 8);
    for (let i = 0; i < 90 && !game.footSupport; i++) game.tick(dt, 0, 1, false, false);
    expect(game.footSupport?.deck.count).toBe(2);
    expect(game.footSupport?.deck.hint).toBe(lianxingApproachHint);
    walk(game, lianxingPoint(u, v));
    const landing = game.height;
    expect(landing - before).toBeGreaterThan(0.35);
    expect(game.footSupport?.deck.hint).toBe(lianxingTurnHint);
    const depth = 5.6 / 12 / 2;
    walk(game, lianxingPoint(first + depth, v));
    expect(game.footSupport?.deck.count).toBe(12);
    expect(game.height - landing).toBeCloseTo(2.08 / 12, 7);

    const otherEnd = -3.825;
    const outer = 5.78;
    for (let i = 0; i < 5; i++) {
      const end = i % 2 ? u : otherEnd;
      const from = i % 2 ? outer : v;
      const lifts = walk(game, lianxingPoint(end, from));
      expect(lifts).toHaveLength(i === 0 ? 11 : 12);
      expect(game.height - landing).toBeCloseTo((i + 1) * 2.08, 5);
      walk(game, lianxingPoint(end, i % 2 ? v : outer));
    }
    expect(game.height).toBeCloseTo(landing + 10.4, 7);
    const save = game.snapshot();
    game.restore(save);
    expect(game.footSupport?.floor).toBe(3);
    expect(game.height).toBeCloseTo(landing + 10.4, 7);
    for (let i = 4; i >= 0; i--) {
      const lane = i % 2 ? outer : v;
      walk(game, lianxingPoint(i % 2 ? u : otherEnd, lane));
      walk(game, lianxingPoint(i % 2 ? otherEnd : u, lane));
      expect(game.height - landing).toBeCloseTo(i * 2.08, 5);
    }
    walk(game, stand);
    expect(game.height).toBeCloseTo(groundLevel(stand.x, stand.z), 2);
    expect(game.footSupport).toBeUndefined();
    expect(game.snapshot().walkLevel).toBeUndefined();
  });
}

test("联兴楼侧墙和平台护栏仍不能穿过", () => {
  const game = build(true);
  expect(game.walkTo({ x: -582.85, z: 38.14 }, 1.06966267)).toBe(true);
  for (let i = 0; i < 88; i++) game.tick(dt, 0, 1, false, false);
  expect(game.footSupport).toBeUndefined();
  expect(distance(game.player, lianxingPoint(u, v))).toBeGreaterThan(1);
  expect(game.walkTo(stand, heading, pitch)).toBe(true);
  const at = lianxingPoint(u, 5.1);
  walk(game, at);
  const before = game.height;
  game.view = heading - Math.PI / 2;
  for (let i = 0; i < 75; i++) game.tick(dt, 0, 1, false, false);
  expect(game.height).toBeCloseTo(before, 7);
  expect(distance(at, game.player)).toBeLessThan(0.9);
  expect(game.footSupport?.deck.hint).toBe(lianxingTurnHint);
});
