import { expect, test } from "bun:test";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import {
  dongyuanCourt,
  dongyuanCourtPlace,
  dongyuanLocal,
  dongyuanPoint,
} from "../src/pages/home/dongyuan-court";
import { campusGame } from "./campus-fixture";
import { walkClear } from "../src/pages/home/walking-route";

test("the Dongyuan meeting label resolves to the paved run-off by its net", () => {
  for (const query of dongyuanCourt.aliases) {
    const place = searchPlaces(query, "运动")[0];
    expect(place).toEqual(dongyuanCourtPlace);
    expect(walkTarget(place!)).toMatchObject(dongyuanCourt.meeting);
  }
});

for (const high of [false, true]) {
  test(`the Dongyuan meeting point reaches both players but the net blocks a direct crossing · ${high ? "high" : "low"}`, () => {
    const game = campusGame(high);
    const { center, meeting, players, halfWidth, halfLength, netHalfWidth } = dongyuanCourt;
    const [north, south] = players;
    expect(walkTarget(dongyuanCourtPlace)).toMatchObject(meeting);
    expect(game.solid(meeting.x, meeting.z, 0.72)).toBe(false);
    expect(game.solid(center.x, center.z, 0.34, 0.92)).toBe(true);
    expect(game.solid(center.x, center.z, 0.34, 1.18)).toBe(false);
    expect(walkClear(game, north, south)).toBe(false);
    const outsidePost = dongyuanPoint(netHalfWidth + 0.9, 0);
    expect(game.solid(outsidePost.x, outsidePost.z, 0.34)).toBe(false);
    for (const position of players) {
      const { u, v } = dongyuanLocal(position);
      expect(Math.abs(u)).toBeLessThan(halfWidth);
      expect(Math.abs(v)).toBeLessThan(halfLength);
      expect(walkClear(game, meeting, position)).toBe(true);
    }
  });
}
