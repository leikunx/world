import { expect, test } from "bun:test";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance } from "../src/pages/home/game";
import { campusGame } from "./campus-fixture";
import { WalkingGuide } from "../src/pages/home/walking-route";

// Player starts from the corresponding review routes. Lot IDs let the
// camera check find the real modelled doors without using the arrival yaw.
const journeys = [
  ["b382487", "芙蓉3", 156166982, -588.29, -357.3],
  ["b393337", "勤业1-3", 560033628, -457.21, -389.25],
  ["b393342", "勤业4", 560033630, -456.83, -389.62],
  ["b393344", "勤业6", 560033631, -302.37, -551.9],
  ["b393347", "勤业7", 560033632, -389.09, -458.67],
  ["b393383", "凌云4", 560035885, -348.55, -491.24],
  ["b393385", "凌云7", 560035890, -301.67, -553.5],
  ["b393368", "凌云6", 560033625, -376.82, -431.57],
  ["b393364", "凌云2", 560033622, -329.89, -398.93],
  ["b393362", "凌云1", 560033621, -343.62, -358.19],
  ["b393366", "凌云3", 560033623, -309.69, -317.97],
] as const;
const dt = 1 / 60;

test("the Qinye guide first walks off the reviewed outdoor stair onto open ground", () => {
  const [key, , , x, z] = journeys[1];
  const game = campusGame(false);
  const start = { x, z };
  const target = walkTarget(directoryPlaces.find((place) => place.key === key)!);
  expect(game.walkTo(start, 0)).toBe(true);
  expect(distance(game.player, start)).toBe(0);
  expect(game.footSupport?.floor).toBe(0);
  expect(game.footSupport?.deck.count).toBe(20);
  const relocations = game.relocations;

  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    expect(guide.aim?.floor).toBe(0);
    expect(distance(start, guide.aim!)).toBeGreaterThan(0.3);
    expect(distance(start, guide.aim!)).toBeLessThan(0.8);
    guide.toggleFollow();
    for (let i = 0; i < 900 && game.footSupport?.deck.count; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      guide.update();
    }
    expect(game.footSupport?.deck.count).toBeUndefined();
    expect(distance(game.player, { x: -452.79, z: -387.88 })).toBeLessThan(1);
    expect(game.walkingOnGround).toBe(true);
    expect(guide.following).toBe(true);
    expect(game.relocations).toBe(relocations);
  } finally {
    guide.dispose();
  }
});
