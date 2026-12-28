import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { distance, Game } from "../src/pages/home/game";
import { physicsRoom, physicsSeat } from "../src/pages/home/physics-seat-plan";
import { teachingPassage } from "../src/pages/home/teaching-passage";
import { traceSteps, type WalkPoint } from "../src/pages/home/walking-exit";
import { WalkingGuide, walkingRoute } from "../src/pages/home/walking-route";
import { zengcuoanTeaching } from "../src/pages/home/zengcuoan-teaching";

const doorway = { x: 1119.08, z: -309, floor: physicsRoom.floor };
const { stand, book } = physicsSeat.player;
const seat = { x: stand.x, z: stand.z, floor: physicsRoom.floor, entrance: book };
const dt = 1 / 60;

function school() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, true);
  campus.sign = () => {};
  zengcuoanTeaching(campus);
  return game;
}

function plan(game: Game, goal: WalkPoint) {
  const search = walkingRoute(game, goal);
  let result = search.next();
  while (!result.done) result = search.next();
  return result.value;
}

test("the 203 seat guide walks around desks on the second floor", () => {
  const game = school();
  const seed = game.snapshot();
  const archived = { x: 1118.7, z: -308.45, floor: physicsRoom.floor };
  for (const from of [doorway, archived, teachingPassage.upperLanding]) {
    const yaw = stand.yaw;
    game.restore({ ...seed, player: { ...from, yaw }, view: yaw, walkLevel: 2 });
    expect(distance(game.player, from)).toBeLessThan(0.001);
    expect(game.footSupport?.floor).toBe(2);
    expect(traceSteps(game, from, seat, true, 2)).toBeNull();

    const line = plan(game, seat)!;
    expect(line.length).toBeGreaterThan(1);
    expect(line.at(-1)).toEqual(seat);
    for (const [i, point] of line.entries()) {
      expect(point.floor).toBe(2);
      expect(traceSteps(game, line[i - 1] ?? from, point, i === 0, 2)?.floor).toBe(2);
    }

    const relocations = game.relocations;
    const guide = new WalkingGuide(game, seat, true);
    for (let i = 0; i < 250 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 900 && guide.following && distance(game.player, seat) >= 0.4; i++) {
      const input = guide.steer(0, 1, dt, false);
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
      if (game.footSupport?.floor !== 2 || game.relocations !== relocations)
        throw new Error("The seat route left its floor or relocated the player");
    }
    for (let i = 0; i < 60; i++) game.tick(dt, 0, 0, false, false);
    expect(game.walkingOnGround).toBe(true);
    expect(game.footSupport?.floor).toBe(2);
    expect(distance(game.player, seat)).toBeLessThan(0.42);
    guide.dispose();
  }
});

test("floor targets cannot be reached through a missing floor or by using the outside graph", () => {
  const game = school();
  const yaw = stand.yaw;
  const seed = game.snapshot();
  game.restore({ ...seed, player: { ...doorway, yaw }, view: yaw, walkLevel: 2 });
  expect(plan(game, { ...seat, floor: 3 })).toBeUndefined();
  const toArch = plan(game, teachingPassage.arch)!;
  expect(toArch[0]?.floor).toBe(2);
  expect(toArch.some(({ floor }) => floor === 1)).toBe(true);
  expect(distance(toArch.at(-1)!, teachingPassage.arch)).toBeLessThan(0.001);

  game.restore({ ...seed, player: { ...teachingPassage.arch, yaw }, view: yaw });
  expect(game.footSupport?.floor).toBeFalsy();
  expect(plan(game, seat)).toBeUndefined();
});
