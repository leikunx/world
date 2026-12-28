import { expect, test } from "bun:test";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game, distance } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { coachGap } from "../src/pages/home/transit-camera";
import { coachPose } from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture } from "../src/pages/home/transit-platform";
import { WalkingGuide } from "../src/pages/home/walking-route";
import { westVillageCrossings } from "../src/pages/home/west-village-pedestrian";

const dt = 1 / 60;
const review = { x: -1155.23, z: -582.59 };
const coachCenter = { x: -1156.0748, z: -588.7152 };
const phase = 4626.4;

function settle(guide: WalkingGuide) {
  for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
}

for (const idle of [0, 121]) {
  test(`held forward bypasses the reviewed B11 convoy with ${idle} s at rest`, () => {
    const game = new Game();
    const { routes, stops } = transitNetwork();
    for (const stop of stops.values()) game.obstacles.push(...furniture(stop));
    const track = routes.find(
      (route) =>
        route.line.number === "B11" && distance(coachPose(route, phase, 1), coachCenter) < 0.05,
    )!;
    const target = walkTarget(directoryPlaces.find((place) => place.key === "osm-409154038")!);
    expect(game.walkTo(review, 0)).toBe(true);
    const guide = new WalkingGuide(game, target, true);
    settle(guide);
    const initial = guide.remaining!;
    const movingBefore = game.relocations;
    const buses = [phase, phase - 12, phase - 24].map((s) => ({
      scale: 1,
      speed: 0,
      away: 0,
      pose: coachPose(track, s, 1),
    }));
    game.busAt = (x, z, r, h) =>
      buses.some((bus) => coachGap(bus, x, terrainHeight(x, z) + h, z, r, false) < 0);
    guide.toggleFollow();
    const initialAim = guide.aim;
    expect(guide.steer(0, 1, dt, false)).toEqual({ x: 0, y: 0 });
    expect(guide.statusMessage).toContain("公交占道");
    if (idle) {
      for (let t = 0; t < idle * 1000; t += 100) {
        guide.steer(0, 0, dt, false);
        guide.update(t);
      }
      expect(game.player).toMatchObject(review);
      expect(guide.aim).toBe(initialAim);
      expect(guide.remaining).toBe(initial);
    }
    let firstStep = Infinity;
    let maxIncrease = 0;
    for (let frame = 0; frame < 70 / dt && distance(game.player, target) > 0.4; frame++) {
      const input = guide.steer(0, 1, dt, false);
      // Publishing a new line while the feet are still planted cannot
      // change the mileage shown for the occupied leg.
      if (distance(game.player, review) < 0.03 && guide.remaining !== initial)
        throw Error("Measured new mileage before the walker moved");
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, true, false);
      if (frame % 5 === 0) guide.update(idle * 1000 + frame * dt * 1000);
      if (!guide.following || guide.replanning)
        throw Error("Lost the original route while bypassing");
      if (game.busAt(game.player.x, game.player.z, 0.34, 0))
        throw Error("Entered a coach footprint");
      if (distance(game.player, review) >= 0.08) firstStep = Math.min(firstStep, frame * dt);
      maxIncrease = Math.max(maxIncrease, guide.remaining! - initial);
    }
    expect(firstStep).toBeLessThan(1);
    expect(maxIncrease).toBeLessThan(22);
    expect(distance(game.player, target)).toBeLessThanOrEqual(0.4);
    expect(game.relocations).toBe(movingBefore);
  });
}

test("an enclosed occupied leg offers a checked retreat while preserving the route", () => {
  const game = new Game();
  const start = { x: -269.9, z: 181.8 };
  const target = { x: start.x + 9, z: start.z };
  expect(game.walkTo(start, 0)).toBe(true);
  const guide = new WalkingGuide(game, target);
  settle(guide);
  guide.toggleFollow();
  const aim = guide.aim;
  const initial = guide.remaining;
  let blocked = true;
  game.busAt = (x, _z, r) => blocked && x > start.x + 0.8 - r;
  for (let frame = 0; frame < 2.4 / dt && guide.following; frame++) {
    const input = guide.steer(0, 1, dt, false);
    expect(input).toEqual({ x: 0, y: 0 });
    game.tick(dt, input!.x, input!.y, true, false);
    guide.update(frame * dt * 1000);
  }
  expect(guide.following).toBe(false);
  expect(guide.statusMessage).toBe("已退出跟随，先向西侧空处退开 · 箭头在视角后方");
  const before = game.view;
  game.view = before + Math.PI;
  expect(guide.statusMessage).toBe("已退出跟随，先向西侧空处退开 · 箭头在视角前方");
  game.view = before;
  expect(game.player).toMatchObject(start);
  blocked = false;
  guide.update(3000);
  expect(guide.aim).toBe(aim);
  expect(guide.remaining).toBe(initial);
  expect(guide.following).toBe(false);
});

test("the crossing hint accompanies following and yields to the obstruction instruction", () => {
  const game = new Game();
  const [[x, z], [u, v]] = westVillageCrossings[1]!;
  const start = { x, z };
  expect(game.walkTo(start, 0)).toBe(true);
  const guide = new WalkingGuide(game, { x: u, z: v });
  settle(guide);
  expect(guide.crossingHint).toBeUndefined();
  guide.toggleFollow();
  expect(guide.crossingHint).toBe("前方过街 · 留意来车");
  game.busAt = (x, z, r) => distance({ x, z }, start) + r > 1.4;
  expect(guide.steer(0, 1, dt, false)).toEqual({ x: 0, y: 0 });
  expect(guide.statusMessage).toBe("公交占道 · 按住前进尝试绕行");
  expect(guide.crossingHint).toBeUndefined();
  game.busAt = () => false;
  guide.steer(0, 1, dt, false);
  expect(guide.crossingHint).toBe("前方过街 · 留意来车");
  guide.toggleFollow();
  expect(guide.crossingHint).toBeUndefined();
});
