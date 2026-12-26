import { expect, test } from "bun:test";
import { Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game, distance } from "../src/pages/home/game";
import { travelTarget, travelTo } from "../src/pages/home/atlas";
import freePin from "../../../test/dataset/020-建南大会堂/07-测试用例/地图落点.json";
import { seatingPlan } from "../src/pages/home/hall-details";
import { auditorium, studentCentre } from "../src/pages/home/hall-shell";
import { southHall } from "../src/pages/home/jiannan";
import { hall } from "../src/pages/home/shangxian";
import { ziqin } from "../src/pages/home/ziqin";
import { plaza } from "../src/pages/home/ziqin-frame";
import { walkStart, searchPlaces } from "../src/pages/home/campus-index";

type Mark = readonly [number, number];
function building(position: typeof hall = hall) {
  const game = new Game();
  const c = new Campus(new Scene(), game, true);
  c.sign = () => {};
  if (position === hall) southHall(c);
  else ziqin(c);
  c.place(position.x, position.z, position.yaw);
  const at = ([u, d]: Mark) => c.project(u, -d);
  function start(mark: Mark) {
    const p = at(mark);
    expect(game.walkTo(p, -position.yaw)).toBe(true);
    expect(distance(p, game.player)).toBeLessThan(0.01);
  }
  function walk(...path: Mark[]) {
    for (const mark of path) {
      const p = at(mark);
      let budget = Math.ceil(42 * distance(p, game.player)) + 65,
        step = 0;
      while (distance(p, game.player) > 0.05 && budget-- > 0) {
        const before = game.height;
        game.view = Math.atan2(p.x - game.player.x, game.player.z - p.z);
        game.tick(1 / 60, 0, 1, false, false);
        step = Math.max(step, Math.abs(game.height - before));
      }
      const label = "to " + mark + " via " + JSON.stringify(game.player);
      expect(distance(p, game.player), label).toBeLessThan(0.07);
      expect(step, label).toBeLessThan(0.246);
      expect(game.onRoof || game.flying || game.boating).toBe(false);
    }
  }
  function resume(level: 1 | 2) {
    const y = game.height;
    const save = JSON.parse(JSON.stringify(game.snapshot()));
    expect(isSaveData(save)).toBe(true);
    expect(game.footSupport?.floor).toBe(level);
    game.restore(save);
    expect(distance(game.player, save.player)).toBeLessThan(0.001);
    expect(game.height).toBeCloseTo(y, 5);
    expect(game.footSupport?.floor).toBe(level);
  }
  return { game, at, start, walk, resume };
}

test("020 · picking a roof from the flat map leaves the player outside, a walk can enter", () => {
  const { game } = building();
  const point = { x: freePin.选点[0]!, z: freePin.选点[1]! };
  const target = travelTarget(game, point, -1);
  const preview = game.teleportLanding(target, target.yaw);
  expect(travelTo(game, point, -1)).toContain("安全位置");
  expect(preview).toEqual(game.player);
  expect(game.footSupport?.floor ?? 0).toBe(0);
  const displacement = distance(game.player, point);
  expect(displacement).toBeGreaterThan(freePin.最近距离范围米[0]!);
  expect(displacement).toBeLessThan(freePin.最近距离范围米[1]!);
  expect(game.walkTo(point, 0)).toBe(true);
  expect(distance(game.player, point)).toBeLessThan(0.01);
  expect(game.walks!.roomAt(point.x, point.z, game.height)?.hint).toContain("一楼观众席");
});

test("JN01 and JN05 · climb from the track, enter the portico and return from the stage on foot", () => {
  const { game, start, walk, resume } = building();
  start([4, -28.85]);
  const y = game.height;
  walk([4, -4.74], [0, -4.74], [0, 4]);
  expect(game.height - y).toBeCloseTo(9.04, 3);
  resume(1);
  walk([0, 23.17], [0, 50.42]);
  expect(game.height).toBeCloseTo(13.65, 1);
  walk([10, 50.42], [10, 55.2], [0, 55.2]);
  expect(game.height).toBeCloseTo(14.79, 3);
  resume(1);
  walk([0, 60.02]);
  expect(game.height).toBeCloseTo(15.303, 3);
  walk(
    [0, 55.2],
    [-10, 55.2],
    [-10, 50.42],
    [0, 50.42],
    [0, 4],
    [0, -4.74],
    [4, -4.74],
    [4, -28.85],
  );
  expect(game.height).toBeCloseTo(y, 4);
});
test("JN02/03 · three archways and three pairs of side doors, solid windows and piers", () => {
  const { game, at, start, walk } = building();
  expect(auditorium.arches.map((a) => a[0])).toEqual([-7.96, 0, 7.96]);
  expect(auditorium.side).toEqual([21.55, 33.25, 44.95]);
  for (const x of [-7.96, 0, 7.96]) {
    start([x, -4.95]);
    walk([x, 3.6], [x, -4.95]);
  }
  for (const sign of [-1, 1]) {
    for (const d of [21.55, 33.25, 44.95]) {
      start([sign * 25, d]);
      walk([sign * 18.88, d]);
      expect(game.footSupport?.floor).toBe(1);
      walk([sign * 25, d]);
      for (const drift of [-2.54, 2.54]) {
        const p = at([sign * 20.22, d + drift]);
        expect(game.solid(p.x, p.z, 0.34)).toBe(true);
      }
    }
    for (const [u, d] of [
      [2.56, -1.96],
      [6.4, -1.96],
      [4.61, 1.84],
    ] as const) {
      const p = at([u * sign, d]);
      expect(game.solid(p.x, p.z, 0.34)).toBe(true);
    }
  }
});
test("JN04/06 · climb both foyer stairs, cross the upper gallery and descend at the stage", () => {
  const { game, start, walk, resume } = building();
  for (const s of [-1, 1]) {
    start([0, -4.66]);
    walk(
      [0, 3.1],
      [s * 12, 3.1],
      [s * 13.8, 1.68],
      [s * 18.25, 1.68],
      [s * 18.25, 12],
      [s * 18.25, 15],
      [0, 15],
    );
    expect(game.height).toBeCloseTo(19.39, 3);
    resume(2);
    walk(
      [-s * 18.25, 15],
      [-s * 16.36, 17.1],
      [-s * 16.36, 20.9],
      [-s * 15.09, 21.19],
      [-s * 15.09, 24.29],
      [-s * 16.12, 24.5],
      [-s * 16.12, 48.2],
      [-s * 18.25, 49.62],
      [-s * 18.14, 49.8],
      [-s * 18.14, 60.3],
      [-s * 15.6, 60.3],
      [-s * 15.6, 50.16],
      [0, 50.16],
      [0, -4.66],
    );
    expect(game.height).toBeCloseTo(13.92, 3);
  }
});
test("JN05 · numbered stalls, column gaps and the unnumbered part of the upper plan", () => {
  const seats = [...seatingPlan().values()].flat();
  const lower = seats.filter((s) => s.number !== 0);
  expect(lower).toHaveLength(3130);
  expect(seats.length - lower.length).toBe(912);
  expect(new Set(lower.map((s) => s.z)).size).toBe(50);
  expect(new Set(lower.map((s) => [s.z, s.number].join("/"))).size).toBe(3130);
  expect(
    lower.every((s) => s.number % 2 === (s.x < 0 ? 1 : 0) && s.number > 0 && s.number <= 68),
  ).toBe(true);
  const { game, start, at } = building();
  for (const d of [9.85, 21.55, 33.25, 44.95]) {
    const p = at([1.285, d]);
    expect(game.walks!.blocked(p.x, p.z, 13.5, 15.86, 0.33)).toBe(true);
  }
  start([0, 20.77]);
  game.view = Math.PI / 2 - hall.yaw;
  for (let i = 0; i < 75; i++) game.tick(1 / 60, 0, 1, true, false);
  expect(distance(game.player, at([0, 20.77]))).toBeLessThan(0.82);
});
test("048 · the public approach bisects the two street wings and stops at glass", () => {
  const { game, start, walk, at } = building(plaza);
  expect(studentCentre.door).toEqual([10.1, -7.3]);
  expect(plaza.yaw - 0.252).toBeCloseTo(Math.PI / 4, 7);
  const pin = walkStart(searchPlaces("自钦楼", "")[0]!);
  expect(distance(pin, at([0, -11.5]))).toBeLessThan(0.03);
  const origin = at([0, 0]);
  expect(origin.x).toBeGreaterThan(-480);
  expect(origin.z).toBeGreaterThan(-147);
  start([0, -11.5]);
  walk([0, -1.12]);
  game.view = -plaza.yaw;
  for (let i = 0; i < 80; i++) game.tick(1 / 60, 0, 1, true, false);
  expect(distance(game.player, origin)).toBeLessThan(1.05);
  expect(distance(game.player, origin)).toBeGreaterThan(0.22);
  walk([0, -11.5]);
});

test("JN04 · walk the stepped rear bench aisles, reload at row fourteen, and return", () => {
  const { start, game, walk, resume } = building();
  const [d, pitch, rise, rows] = auditorium.terraces as [number, number, number, number];
  expect(rows).toBe(14);
  const banks = auditorium.banks.filter((row) => row[5] && row[1]! <= 14.16);
  expect(banks.reduce((n, row) => n + row[3]!, 0)).toBe(812);
  for (const side of [-1, 1]) {
    start([0, 3.1]);
    walk(
      [12 * side, 3.1],
      [13.8 * side, 1.68],
      [18.25 * side, 1.68],
      [18.25 * side, 15],
      [5.143 * side, 15],
    );
    const landingY = game.height;
    for (let row = 0; row < rows; row++) {
      const depth = d - row * pitch;
      walk([5.143 * side, depth]);
      expect(game.height).toBeCloseTo(landingY + row * rise, 4);
      expect(
        banks
          .filter((bank) => Math.abs(bank[1]! - depth) < 0.005)
          .every((bank) => Math.abs(bank[2]! - (auditorium.balcony + row * rise)) < 0.005),
      ).toBe(true);
    }
    resume(2);
    walk([5.143 * side, 15], [0, 15]);
    expect(game.height).toBeCloseTo(landingY, 4);
  }
});
