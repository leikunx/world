import { expect, test } from "bun:test";
import { Raycaster, Vector3 } from "three";
import recreation from "../../../data/osm/recreation.json" with { type: "json" };
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { distance, type Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { inside, type Outline } from "../src/pages/home/geography";
import { haiyunApproach } from "../src/pages/home/haiyun-tour";
import { terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { sportsLocal, sportsPoint } from "../src/pages/home/sports-coordinates";
import { WalkingGuide, walkClear, walkingSurvey } from "../src/pages/home/walking-route";
import { staticRays } from "./camera-occlusion";
import { campusGame, campusScene } from "./campus-fixture";

// Independently frozen in dataset 321, 公寓坡口与场边宽阶, HY-AP01–07.
// Metres and support heights below describe the game, not field measurements.
function at(u: number, v: number): Point {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
}
const start = at(-66, 283.07),
  bend = at(-46.04, 287.76),
  junction = at(-2.69, 290.4),
  red = at(13.5, 290.4);
const track = recreation.track.r20294581;
const rubber = ({ x, z }: Point) =>
  inside(track.outer[0] as Outline, x, z) && !inside(track.inner[0] as Outline, x, z);
// Keep the three original 22 cm rises relative to the paving before the first step.
const facing = [0.22, 0.44, 0.66];

function record(game: Game) {
  const placed = game.relocations;
  const levels: number[] = [];
  let previous = game.height,
    low = Infinity,
    foot = NaN,
    greatest = 0;
  const marks = new Set<string>();
  return {
    levels,
    marks,
    step() {
      const [u, v] = sportsLocal(game.player.x, game.player.z);
      if (v > 278 && v < 298 && u >= -67 && u < 14.5) {
        greatest = Math.max(greatest, Math.abs(game.height - previous));
        if (u < -13) marks.add("slope");
        if (Math.abs(u + 8.14) < 0.25) marks.add("drain");
        if (distance(game.player, junction) < 1) {
          marks.add("street");
          low = Math.min(low, game.height);
        }
        if (u > 2 && u < 3.5 && Math.abs(v - 290.4) < 2.5) {
          marks.add("foot");
          foot = game.height;
        }
        if (game.footSupport?.deck.count && u > 3 && u < 6.2 && levels.at(-1) !== game.height)
          levels.push(game.height);
        if (u > 6.15 && u < 7.4 && game.footSupport?.deck.count === 0) marks.add("landing");
        if (u > 7.5 && u < 8.6) marks.add("strip");
        if (u > 10 && rubber(game.player)) marks.add("track");
        if (!game.walkingOnGround || game.underground || game.onOverpass || game.footSupport?.floor)
          throw Error("Player left the outdoor walk at " + [u, v].join(","));
      }
      previous = game.height;
    },
    check(up: boolean) {
      expect(game.relocations).toBe(placed);
      expect(greatest).toBeLessThanOrEqual(0.245);
      expect(low).toBeLessThan(terrainHeight(start.x, start.z));
      expect(low).toBeLessThan(terrainHeight(red.x, red.z));
      const rises = levels.map((h) => +(h - foot).toFixed(2));
      expect(rises).toEqual(up ? facing : [...facing].reverse());
      const keys = ["slope", "drain", "street", "foot", "landing", "strip", "track"];
      expect([...marks]).toEqual(up ? keys : keys.reverse());
    },
  };
}

for (const high of [false, true]) {
  test(
    "apartment drive, cross street, planted gap and real step contacts in both directions, high=" +
      high,
    () => {
      const g = campusGame(high),
        plan = walkingSurvey(g);
      for (const sprint of [false, true]) {
        expect(g.walkTo(start, 0)).toBe(true);
        for (const up of [true, false]) {
          const checks = record(g);
          let frames = 0;
          for (const target of up ? [bend, junction, red] : [junction, bend, start]) {
            expect(walkClear(plan, g.player, target)).toBe(true);
            while (distance(g.player, target) > 0.105 && frames++ < 5400) {
              const dx = target.x - g.player.x,
                dz = g.player.z - target.z;
              const length = Math.max(0.45, Math.hypot(dx, dz));
              g.tick(1 / 60, dx / length, dz / length, sprint, false);
              checks.step();
            }
            expect(distance(g.player, target)).toBeLessThan(0.12);
          }
          checks.check(up);
        }
      }
    },
  );

  test(
    "walk decks meet the rendered stone and no curb protrudes through the central passage, high=" +
      high,
    () => {
      const { game, scene } = campusScene(high);
      const cast = staticRays(scene.children);
      const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.5);
      for (const v of [288.9, 290.4, 291.9]) {
        for (const u of [
          -19, -8.15, -7, -2.69, 1.53, 2.55, 3.98, 4.09, 4.54, 4.77, 5.28, 5.48, 5.92, 6.34, 7.28,
          7.7, 8.41, 10.3, 13.5,
        ]) {
          const p = at(u, v);
          const y = game.walks?.sample(p.x, p.z)?.y ?? terrainHeight(p.x, p.z);
          ray.ray.origin.set(p.x, y + 0.56, p.z);
          const hit = cast(ray)[0];
          expect(hit, [u, v].join(",")).toBeDefined();
          expect(Math.abs(hit!.point.y - y), [u, v].join(",")).toBeLessThan(0.04);
        }
      }
      for (const [v, count] of [
        [271, 1],
        [278, 2],
        [290.4, 3],
        [301, 2],
        [307, 1],
      ] as const) {
        const p = at(5.74, v);
        expect(game.walks?.sample(p.x, p.z)?.deck.count).toBe(count);
      }
    },
  );
}

test("five walking starts, outdoor saves and clearances through the tree row and the bend", () => {
  const g = campusGame(true);
  for (const [index] of haiyunApproach.views.entries()) {
    const [p, yaw, pitch] = walkFromScene(haiyunApproach, index);
    expect(g.walkTo(p, yaw, pitch)).toBe(true);
    expect(distance(g.player, p)).toBeLessThan(0.01);
    for (let i = 0; i < 22; i++) g.tick(1 / 60, 0, 1, false, false);
    expect(distance(g.player, p)).toBeGreaterThan(0.5);
  }
  for (const p of [
    start,
    bend,
    junction,
    ...[3.92, 4.32, 5.05, 5.74, 6.58, 7.95].map((u) => at(u, 290.4)),
    red,
  ]) {
    expect(g.walkTo(p, 0)).toBe(true);
    const saved = g.snapshot(),
      y = g.height;
    const other = campusGame(false);
    other.restore(saved);
    expect(distance(p, other.player)).toBeLessThan(0.005);
    expect(other.height).toBeCloseTo(y, 4);
    expect(other.walkingOnGround).toBe(true);
    expect(other.footSupport?.floor ?? 0).toBe(0);
    for (let i = 0; i < 14; i++) other.tick(1 / 60, 0, 1, false, false);
    expect(distance(other.player, p)).toBeGreaterThan(0.15);
  }
  for (const p of [at(2.55, 286.8), at(2.55, 293.95), at(-8.1, 281), at(-10.15, 284.96)]) {
    expect(g.solid(p.x, p.z, 0.34)).toBe(true);
    const save = g.snapshot();
    g.restore({ ...save, player: { ...p, yaw: 0 } });
    expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
    expect(distance(g.player, p)).toBeLessThan(2.1);
  }
});

function follow(g: Game, t: WalkTarget, up: boolean) {
  const guide = new WalkingGuide(g, t, true);
  try {
    for (let i = 0; i < 2000 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    const checks = record(g);
    for (let i = 0; i < 5400 && guide.following && distance(g.player, t) > 0.2; i++) {
      const input = guide.steer(0, 1, 1 / 60, false);
      g.tick(1 / 60, input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
      checks.step();
    }
    expect(distance(g.player, t), t.name).toBeLessThan(0.26);
    checks.check(up);
  } finally {
    guide.dispose();
  }
}

test("the directory follows the same cross street and stairs from the dorm and restaurant both ways", () => {
  const trackTarget = walkTarget(searchPlaces("海韵北区田径场", "")[0]!);
  expect(trackTarget.key).toBe("haiyun-track");
  const g = campusGame(false);
  for (const key of ["haiyun-9", "hy-5", "b390043"]) {
    const home = walkTarget(searchPlaces("", "").find((p) => p.key === key)!);
    expect(g.walkTo(home, 0)).toBe(true);
    follow(g, trackTarget, true);
    follow(g, home, false);
  }
});

test("099 · following from the actual directory drop crosses the broad steps in both directions", () => {
  const dining = searchPlaces("099", "餐饮")[0]!;
  const start = walkStart(dining);
  const g = campusGame(false);
  expect(g.walkTo(start, start.yaw)).toBe(true);
  expect(distance(g.player, start)).toBeLessThan(0.01);
  const track = walkTarget(searchPlaces("海韵北区田径场", "")[0]!);
  expect(track.key).toBe("haiyun-track");
  follow(g, track, true);
  const home = walkTarget(searchPlaces("099", "餐饮")[0]!);
  expect(home.key).toBe("b390043");
  follow(g, home, false);
});
