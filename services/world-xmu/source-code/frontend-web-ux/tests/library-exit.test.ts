import { expect, test } from "bun:test";
import { haiyunDiningTarget } from "../src/pages/home/haiyun-dining-address";
import { libraryExitDoor, libraryExitHint, libraryExitPath } from "../src/pages/home/library-exit";
import { campusGame } from "./campus-fixture";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dining = haiyunDiningTarget("b390040")!;
test("library egress requires a walkable south doorway", () => {
  const { inside, threshold, outside } = libraryExitDoor;
  expect(libraryExitPath(outside, () => false).next()).toEqual({ done: true, value: [] });
  expect(libraryExitHint(outside)).toBeUndefined();
  expect(libraryExitHint(inside)).toContain("南侧正门出馆");
  expect(
    libraryExitPath(inside, (from, to) => from !== threshold || to !== outside).next(),
  ).toEqual({ done: true, value: undefined });
});

test("walking guides replan if new geometry could block the route or the district is replaced", () => {
  const game = campusGame(false);
  const from = { x: 1083.02, z: -288.18 };
  for (const replaceDistrict of [true, false]) {
    expect(game.walkTo(from, 0)).toBe(true);
    const guide = new WalkingGuide(game, dining, true);
    try {
      for (let i = 0; i < 1800 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      if (replaceDistrict) game.obstacles = [...game.obstacles];
      else game.obstacles.push({ x: dining.x, z: dining.z, w: 0.6, d: 0.6, height: 1 });
      guide.update();
      expect(guide.replanning).toBe(true);
      expect(guide.following).toBe(true);
    } finally {
      guide.dispose();
    }
  }
});
