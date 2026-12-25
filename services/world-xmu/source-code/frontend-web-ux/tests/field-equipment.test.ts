import { test, expect } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { fieldLevel } from "../src/pages/home/heightmap";
import { terrainHeight } from "../src/pages/home/relief";
import { footing } from "../src/pages/home/acoustics";
import { walks } from "../src/pages/home/walk-surfaces";
import { fieldStand, standOrigin } from "../src/pages/home/field-stand";
import { barPairs } from "../src/pages/home/field-exercise";
import { paintedTube } from "../src/pages/home/football-goal";
import { playFields } from "../src/pages/home/running-tracks";
import { barsPoint, shangxian, yanwu } from "../src/pages/home/track-plan";
import { standPoint } from "../src/pages/home/shangxian";
import { haiyunSports } from "../src/pages/home/haiyun-sports";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { fieldTours } from "../src/pages/home/field-tours";
import { searchPlaces } from "../src/pages/home/campus-index";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";
import { courses } from "../src/pages/home/trial-courses";

function world(high: boolean) {
  const game = new Game(),
    c = new Campus(new Scene(), game, high);
  c.sign = () => {};
  c.lot = "survey";
  c.base = 29;
  c.rooftop = true;
  c.place(2, 10, 1.4);
  const seed = c.seed;
  playFields(c);
  haiyunSports(c);
  expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop, c.seed]).toEqual([
    2,
    10,
    1.4,
    29,
    "survey",
    true,
    seed,
  ]);
  c.lot = "";
  c.rooftop = false;
  c.place(yanwu.x, yanwu.z, -yanwu.angle);
  c.base = terrainHeight(yanwu.x, yanwu.z);
  expect(standOrigin).toEqual({ x: yanwu.x, z: yanwu.z, yaw: -yanwu.angle });
  fieldStand(c, (u, v, w, d, h) => walks(c).landing(c, u, v, w, d, c.base! + h));
  const parts = c.bins.get(paintedTube)!;
  const hit = (p: Point, r = 0.34) => game.solid(p.x, p.z, r);
  const rows = (p: Point, h: number, len: number) =>
    parts.filter(({ matrix: m }) => {
      const e = m.elements;
      return (
        Math.hypot(e[12]! - p.x, e[14]! - p.z, e[13]! - h) < 0.01 &&
        Math.abs(Math.hypot(e[4]!, e[5]!, e[6]!) - len) < 0.001
      );
    });
  return { game, c, hit, rows };
}

function walk(game: Game, p: Point) {
  let budget = Math.ceil(35 * distance(p, game.player)) + 60;
  while (distance(p, game.player) > 0.05 && budget-- > 0) {
    const previous = game.height;
    game.view = Math.atan2(p.x - game.player.x, game.player.z - p.z);
    game.tick(1 / 60, 0, 1, false, false);
    expect(Math.abs(game.height - previous)).toBeLessThan(0.246);
  }
  expect(distance(p, game.player), JSON.stringify([p, game.player])).toBeLessThan(0.06);
}

for (const high of [false, true]) {
  test("SX01 · horizontal bars, pairs, wall bars and ladders on the sand, high=" + high, () => {
    const { game, hit, rows } = world(high);
    const at = barsPoint;
    for (let i = 0; i < 12; i++) {
      const x = 9.2 + i * 1.44,
        z = -1.66 - 0.044 * x,
        h = 2.29 + 0.12 * Math.floor(i / 4);
      const centre = at(x + 0.72, z - 0.03168);
      expect(rows(centre, fieldLevel + h - 0.08, 1.444)).toHaveLength(1);
      expect(hit(centre)).toBe(false);
      expect(hit(at(x, z))).toBe(true);
    }
    expect(barPairs).toHaveLength(5);
    expect(new Set(barPairs.map((a) => a[3])).size).toBe(2);
    for (const [x, z, d, h] of barPairs) {
      for (const sign of [-1, 1]) {
        const p = at(x, z + 0.305 * sign);
        expect(hit(p, 0.02)).toBe(true);
        expect(rows(p, fieldLevel + h + 0.04, d)).toHaveLength(1);
        expect(terrainHeight(p.x, p.z)).toBeCloseTo(fieldLevel, 3);
      }
      expect(hit(at(x, z + 1.16))).toBe(false);
    }
    for (let j = 0; j < 10; j++)
      expect(rows(at(0.875, -0.59), fieldLevel + 0.31 + 0.244 * j, 1.19)).toHaveLength(1);
    expect(hit(at(1.02, -0.59))).toBe(true);
    for (const [u, v, n] of [
      [23.4, 1.85, 9],
      [30.4, 0.56, 27],
    ] as const) {
      for (let j = 0; j <= n; j++) {
        expect(rows(at(u + 0.35 * j, v), fieldLevel + 2.525, 1.033)).toHaveLength(1);
        expect(hit(at(u + 0.35 * j, v))).toBe(false);
      }
      expect(hit(at(u, v + 0.52))).toBe(true);
    }
    for (const [p, tone] of [
      [at(14.4, 2.9), "sand"],
      [at(15, 9.52), "track"],
      [at(15, 12), "grass"],
    ] as const) {
      Object.assign(game.player, p);
      expect(footing(game)).toBe(tone);
    }
    for (let d = 26; d < 43; d += 0.1) expect(hit(standPoint(-117, d), 0.6)).toBe(false);
    const sprint = courses.find((course) => course.id === "track")!;
    for (const p of [sprint.origin, ...sprint.gates]) {
      expect(hit(p, sprint.width)).toBe(false);
      expect(shangxian.ground(p.x, p.z)).toBe("track");
    }
  });
  test(
    "SX02/YW01/HY01 · all eight frames, front opening and three sides of each net, high=" + high,
    () => {
      const { game, c, hit, rows } = world(high);
      function check(at: (x: number, z: number) => Point, w: number, h: number, d: number) {
        const front = at(0, 0),
          r = w > 6 ? 0.06 : 0.047,
          y = terrainHeight(front.x, front.z),
          top = h + 0.069 + r;
        expect(rows(front, y + top, w + 4 * r)).toHaveLength(1);
        for (const side of [-1, 1]) {
          const post = at(side * (w / 2 + r), 0);
          expect(rows(post, y + top / 2, top)).toHaveLength(1);
          expect(hit(post, 0.02)).toBe(true);
          expect(hit(at(side * (w / 2 + r), d * 0.6), 0.04)).toBe(true);
          expect(hit(at(side * (w / 2 - 0.54), 0))).toBe(false);
        }
        for (let k = -3; k <= 3; k++) expect(hit(at((k * w) / 7, 0.83 * d), 0.05)).toBe(true);
        const cords = c.bins.get(paintedTube)!.filter(({ matrix, color }) => {
          const m = matrix.elements;
          return (
            color.getHexString() === "d1dcd8" &&
            Math.hypot(m[12]! - front.x, m[14]! - front.z) < w / 2 + 1
          );
        });
        expect(cords.length).toBeGreaterThan(high ? 100 : 54);
        const start = at(0, -1.2);
        expect(game.walkTo(start, 0)).toBe(true);
        walk(game, at(0, 0.79));
        walk(game, start);
        expect(hit(at(0, -0.2))).toBe(false);
        expect(hit(at(0, d + 0.55))).toBe(false);
      }
      for (const s of [-1, 1]) {
        check((x, z) => shangxian.point(s * (52 + z), x), 7.32, 2.44, 2.12);
        check((x, z) => yanwu.point(s * (52.5 + z), x), 7.32, 2.44, 2.12);
        check((x, z) => shangxian.point(26 * s + x, -31.65 - z), 5, 2, 1.54);
        check(
          (x, z) => {
            const [a, b] = sportsPoint(42.23 + x, 249.4 + s * (41 + z));
            return { x: a, z: b };
          },
          7.32,
          2.44,
          1.67,
        );
      }
    },
  );
}

test("YW02 · ascend and return on both stairways, restore and refuse a drop behind the stand", () => {
  const { game, c, hit } = world(true);
  const field = c.base!;
  for (const side of [-1, 1]) {
    const p = (v: number) => yanwu.point(side * 24.4, v);
    expect(game.walkTo(p(45.2), 0)).toBe(true);
    walk(game, p(55.05));
    expect(game.height).toBeCloseTo(field + 2.24, 4);
    const snap = game.snapshot();
    game.restore(snap);
    expect(game.height).toBeCloseTo(field + 2.24, 4);
    const back = p(55.7);
    expect(game.stepSupport(back.x, back.z, game.footSupport, game.height, 0.34)).toBeNull();
    walk(game, yanwu.point(side * 29.4, 55.05));
    walk(game, p(55.05));
    walk(game, p(45.2));
    expect(game.footSupport).toBeUndefined();
  }
  expect(hit(yanwu.point(0, 51))).toBe(true);
});
test("the three new tours use existing sports records, clear arrivals and unique angles", () => {
  const { hit } = world(false);
  for (const [i, label] of ["上弦场双杠", "演武场看台", "海韵球门"].entries()) {
    expect(searchPlaces(label, "运动")[0]?.key).toBe(["b389702", "b385228", "haiyun-track"][i]);
    const entry = fieldTours[i]!;
    expect(guideEntries.get("scene-" + entry.id)?.entry).toBe(entry);
    expect(entry.views.length).toBe([11, 8, 3][i]!);
    expect(entry.chapters).toHaveLength(entry.views.length);
    for (const angle of entry.views.keys()) {
      const [p] = walkFromScene(entry, angle);
      expect(hit(p), entry.chapters![angle]!.name).toBe(false);
    }
  }
});
