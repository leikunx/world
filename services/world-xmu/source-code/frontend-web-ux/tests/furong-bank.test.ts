import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { buildings } from "../src/pages/home/architecture";
import { arrivalFraming } from "../src/pages/home/atlas";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import { along, campusBank, campusBankAt, rows, shopFront } from "../src/pages/home/public-places";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const point = ([x, z]: [number, number]) => ({ x, z });
const heading = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const origins = [
  { x: -335, z: -21.36 },
  { x: -402, z: -88.5 },
];
const sites = [
  { key: "p389958", name: "中国建设银行厦门南光支行", residence: "芙蓉6" },
  { key: "p389959", name: "中国工商银行（三家村支行）", residence: "芙蓉5" },
];

function stop(game: Game, frames = 90) {
  for (let i = 0; i < frames; i++) game.tick(dt, 0, 0, false, false);
}

test("351 and 352 retain official searches with separate residence and bank destinations", () => {
  for (const { key, name, residence } of sites) {
    const bank = campusBank(key)!;
    const place = searchPlaces(name, "").find((result) => result.key === key)!;
    const home = searchPlaces(residence, "").find(({ key }) => key === bank.hostKey)!;
    expect(walkTarget(place)).toMatchObject({ key, name, ...point(bank.street) });
    expect(walkTarget(place, true)).toMatchObject({ key, name, ...point(bank.arrival) });
    expect(place).toMatchObject({
      noStamp: true,
      junction: { route: "导航到银行台阶", direct: "从银行门前步行" },
      access: { label: "游戏大厅入口", hint: expect.stringContaining("现实门位及开放待核") },
    });
    expect(campusBankAt(home.walk[0]!, home.walk[1]!)).toBeUndefined();
    expect(distance(walkTarget(home), point(bank.street))).toBeGreaterThan(12);
    expect(campusBankAt(...bank.street)).toEqual({ bank, zone: "approach" });
    expect(campusBankAt(...bank.inside)).toEqual({ bank, zone: "interior" });
  }
});

for (const high of [false, true]) {
  test(`351 and 352 ${high ? "high" : "low"} · follow either end of the street to the correct opening`, () => {
    const game = new Game();
    buildings(new Campus(new Scene(), game, high));
    for (const { key, name } of sites) {
      const bank = campusBank(key)!;
      const place = searchPlaces(name, "").find((result) => result.key === key)!;
      const target = walkTarget(place);
      const counter = point(bank.counter);
      const door = point(bank.door);
      for (const origin of origins) {
        expect(game.walkTo(origin, 0)).toBe(true);
        const relocations = game.relocations;
        const guide = new WalkingGuide(game, target, true);
        try {
          for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
          expect(guide.state).toBe("ready");
          guide.toggleFollow();
          for (
            let i = 0;
            i < 4200 && guide.following && distance(game.player, target) >= 0.4;
            i++
          ) {
            const move = guide.steer(0, 1, dt, false);
            game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
            if (i % 5 === 0) guide.update();
          }
        } finally {
          guide.dispose();
        }
        expect(distance(game.player, target)).toBeLessThan(0.4);
        expect(game.footSupport?.floor ?? 0).toBe(0);
        const frame = arrivalFraming(key, false, target.pitch);
        game.faceArrival(door, frame.offset, frame.pitch ?? 0);
        stop(game);
        expect(Math.cos(game.view - heading(game.player, door))).toBeGreaterThan(0.999);
        expect(campusBankAt(game.player.x, game.player.z)).toEqual({ bank, zone: "approach" });
        for (const aspect of [960 / 568, 390 / 844]) {
          const camera = new PerspectiveCamera(61, aspect, 0.065, 175);
          const chase = chaseState({ matches: false });
          for (let i = 0; i < 70; i++) follow(game, camera, chase, dt);
          camera.updateMatrixWorld(true);
          const sign = new Vector3(door.x, bank.floor + 2.96, door.z).project(camera);
          expect(Math.abs(sign.x)).toBeLessThan(0.4);
          expect(Math.abs(sign.y)).toBeLessThan(0.85);
        }
        for (let i = 0; i < 700 && distance(game.player, counter) >= 0.35; i++)
          game.tick(dt, 0, 1, false, false);
        stop(game, 24);
        expect(distance(game.player, counter)).toBeLessThan(0.4);
        expect(game.height).toBeCloseTo(bank.floor, 5);
        expect(campusBankAt(game.player.x, game.player.z)).toEqual({ bank, zone: "interior" });
        game.view = heading(game.player, point(bank.street));
        for (let i = 0; i < 700 && distance(game.player, target) >= 0.35; i++)
          game.tick(dt, 0, 1, false, false);
        stop(game, 24);
        expect(distance(game.player, target)).toBeLessThan(0.4);
        expect(game.relocations).toBe(relocations);
      }

      const start = walkStart(place);
      expect(game.walkTo(start, start.yaw)).toBe(true);
      expect(distance(game.player, point(bank.arrival))).toBeLessThan(0.03);
      expect(game.height).toBeCloseTo(bank.floor, 5);

      const row = rows.find(({ building }) => building === bank.hostKey)!;
      const unit = row.shops.find(({ key }) => key === bank.key)!;
      for (const side of [-1, 1]) {
        const u = unit.u + side * 3.25;
        const glass = point(along(row, u, shopFront));
        expect(game.walkTo(point(along(row, u, shopFront + 0.82)), bank.inwardYaw)).toBe(true);
        for (let i = 0; i < 120; i++) game.tick(dt, 0, 1, false, false);
        expect(distance(game.player, glass)).toBeGreaterThan(0.32);
        expect(campusBankAt(game.player.x, game.player.z)).toEqual({ bank, zone: "approach" });
        expect(game.walks?.roomAt(game.player.x, game.player.z, game.height)?.hint).toContain(
          "固定玻璃",
        );
      }
    }
  });
}
