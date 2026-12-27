import { expect, test } from "bun:test";
import { Scene } from "three";
import { around } from "../../backend-service/social-sites";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { westColleges } from "../src/pages/home/college-west";
import { distance, Game } from "../src/pages/home/game";
import {
  luApproach,
  luDepartureAt,
  luDoor,
  luFrame,
  luKey,
  luPoint,
  luStart,
  luVisit,
} from "../src/pages/home/lu-approach";
import { WalkingGuide } from "../src/pages/home/walking-route";

function district(high: boolean) {
  const game = new Game();
  const c = new Campus(new Scene(), game, high);
  c.sign = () => {};
  buildings(c);
  westColleges(c);
  return game;
}

const dt = 1 / 60;

test("Lu Jiaxi Building's directory aim and walk-in share one exterior identity", () => {
  expect(luFrame).toEqual(collegeFrames.chemistry);
  const visit = luVisit(luKey)!;
  expect(visit.walk).toEqual([luStart.x, luStart.z]);
  expect(visit.look).toEqual([luDoor.x, luDoor.z]);
  expect(luStart.yaw).toBeCloseTo(Math.atan2(luDoor.x - luStart.x, luStart.z - luDoor.z), 8);
  for (const key of ["a-chem", "b382394", "b387933"]) expect(luVisit(key)).toBeUndefined();
  for (const [u, v] of [
    [0, 13.4],
    [-8, 7.1],
    [8, 5.5],
    [0, 3.4],
  ]) {
    const point = luPoint(u!, v!);
    expect(luApproach(point.x, point.z)).toBe(luKey);
    expect(luDepartureAt(point.x, point.z)).toBe(false);
  }
  const original = { x: -1121.09, z: -469.76 };
  expect(luApproach(original.x, original.z)).toBeUndefined();
  expect(luDepartureAt(original.x, original.z)).toBe(true);
  for (const point of [luDoor, luPoint(0, 30), luPoint(-12, 12), luPoint(0, -3)]) {
    expect(luApproach(point.x, point.z)).toBeUndefined();
    expect(luDepartureAt(point.x, point.z)).toBe(false);
  }
});

for (const high of [false, true]) {
  test(`Lu Jiaxi Building's short steps connect the forecourt and its closed door · detail ${high}`, () => {
    const g = district(high);
    expect(g.walkTo(luStart, luStart.yaw, luStart.pitch)).toBe(true);
    expect(g.player).toEqual({ x: luStart.x, z: luStart.z, yaw: luStart.yaw });
    expect(g.stampArrival).toBeUndefined();
    expect(around({ ...g.player, y: g.height }).some(({ site }) => site.key === luKey)).toBe(true);
    for (const u of [-0.85, 0.85]) {
      const start = luPoint(u, 13.4);
      expect(g.walkTo(start, luStart.yaw, luStart.pitch)).toBe(true);
      expect(distance(g.player, start)).toBeLessThan(0.001);
      const relocations = g.relocations;
      const beginning = g.height;
      for (let i = 0; i < 250; i++) g.tick(dt, 0, 1, false, false);
      const plane = luPoint(u, 2.71);
      expect(g.height - beginning).toBeGreaterThan(0.35);
      expect(g.footSupport?.floor).toBe(0);
      expect(luApproach(g.player.x, g.player.z)).toBe(luKey);
      const clearance = distance(g.player, plane);
      expect(clearance).toBeGreaterThan(0.33);
      expect(clearance).toBeLessThan(1);
      expect(around({ ...g.player, y: g.height }).some(({ site }) => site.key === luKey)).toBe(
        true,
      );
      // Walk back through both the stair and the former guide landing area.
      const nearPlaza = luPoint(u, 24);
      for (let i = 0; i < 380 && distance(g.player, nearPlaza) > 0.15; i++) {
        const back = distance(g.player, nearPlaza);
        g.tick(dt, 0, -Math.min(1, back * 2.2), false, false);
      }
      expect(distance(g.player, nearPlaza)).toBeLessThan(0.15);
      expect(g.footSupport).toBeUndefined();
      expect(luApproach(g.player.x, g.player.z)).toBeUndefined();
      expect(luDepartureAt(g.player.x, g.player.z)).toBe(true);
      expect(g.relocations).toBe(relocations);
    }
  });
}

test("the paved approach is reachable by normal following from both sides of the access path", () => {
  const g = district(true);
  for (const u of [-11, 11]) {
    const street = luPoint(u, 23.5);
    expect(g.walkTo(street, -luFrame[2])).toBe(true);
    expect(distance(g.player, street)).toBeLessThan(0.001);
    const previous = g.relocations;
    const guide = new WalkingGuide(g, luStart, true);
    for (let i = 0; guide.state === "planning" && i < 250; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 650 && guide.following && distance(g.player, luStart) >= 0.4; i++) {
      const input = guide.steer(0, 1, dt, false);
      g.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
    }
    expect(distance(g.player, luStart)).toBeLessThan(0.4);
    expect(luApproach(g.player.x, g.player.z)).toBe(luKey);
    expect(g.relocations).toBe(previous);
  }
});
