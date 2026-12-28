import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import {
  along,
  campusBankAt,
  campusMarket,
  campusMarketAt,
  rows,
  shopEntrance,
  shopFront,
} from "../src/pages/home/public-places";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const point = ([x, z]: [number, number]) => ({ x, z });
const heading = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);
const streetEnds = [
  { x: -286, z: -93 },
  { x: -389, z: -92 },
];
const visits = [
  {
    key: "p391225",
    name: "芙蓉5超市",
    hostKey: "b389897",
    host: { x: -340.4124, z: -91.4288 },
    street: { x: -313.3249, z: -99.2497 },
    entrance: { x: -314.8403, z: -106.7481 },
    arcade: { x: -314.2658, z: -103.9056 },
    interior: { x: -315.4247, z: -109.6396 },
    reviewOrigin: { x: -320.77, z: -85.97 },
    direction: "绿色芙蓉5超市",
    register: "收银在入口右侧",
  },
  {
    key: "p391226",
    name: "芙蓉6超市",
    hostKey: "b389914",
    host: { x: -339.3996, z: -85.7863 },
    street: { x: -320.7911, z: -86.5044 },
    entrance: { x: -319.3415, z: -80.1681 },
    arcade: { x: -319.9882, z: -82.995 },
    interior: { x: -318.6836, z: -77.2924 },
    reviewOrigin: { x: -340.14, z: -89.86 },
    direction: "橙色芙蓉6超市",
    register: "收银在入口左侧",
  },
];

function stop(game: Game, frames: number) {
  for (let i = 0; i < frames; i++) game.tick(dt, 0, 0, false, false);
}

test("353 and 354 identify their own doorway axes, independently of the residential galleries", () => {
  for (const {
    key,
    name,
    hostKey,
    host,
    street,
    entrance,
    arcade,
    direction,
    register,
  } of visits) {
    const place = searchPlaces(name, "").find((result) => result.key === key)!;
    const market = campusMarket(key)!;
    const entry = shopEntrance(key)!;
    expect(market).toMatchObject({ key, name, hostKey });
    expect(distance(point(entry.walk), arcade)).toBeLessThan(0.01);
    expect(distance(point(entry.look), entrance)).toBeLessThan(0.01);
    expect(distance(entry.junction!.stop, street)).toBeLessThan(0.01);
    expect(entry).toMatchObject({
      noStamp: true,
      junction: { route: "导航到超市台阶", direct: "从超市门前步行" },
      access: { label: "游戏超市入口" },
    });
    expect(entry.access.hint).toContain(direction);
    expect(entry.access.hint).toContain(register);
    expect(entry.access.hint).toContain("现实门位及开放待核");
    expect(walkStart(place).yaw).toBeCloseTo(heading(street, entrance), 3);
    const guided = walkTarget(place);
    expect(guided).toMatchObject({ key, name });
    expect(guided.arrivalHint).toContain(direction);
    expect(distance(guided, street)).toBeLessThan(0.01);
    expect(distance(guided.entrance!, entrance)).toBeLessThan(0.01);
    expect(distance(walkTarget(place, true), arcade)).toBeLessThan(0.01);
    expect(campusMarketAt(host.x, host.z)).toBeUndefined();
    expect(campusBankAt(street.x, street.z)).toBeUndefined();
    expect(campusMarketAt(street.x, street.z)).toEqual({ market, zone: "approach" });
  }
});

for (const high of [false, true]) {
  test(`353 and 354 ${high ? "high" : "low"} · follow either end of the street, enter, and exit`, () => {
    const game = new Game();
    buildings(new Campus(new Scene(), game, high));
    for (const { key, name, reviewOrigin, interior } of visits) {
      const market = campusMarket(key)!;
      const place = searchPlaces(name, "").find((result) => result.key === key)!;
      const target = walkTarget(place);
      const street = { x: target.x, z: target.z };
      const entrance = target.entrance!;
      const pitch = target.pitch ?? 0;
      for (const origin of [...streetEnds, reviewOrigin]) {
        expect(game.walkTo(origin, 0)).toBe(true);
        const relocations = game.relocations;
        const guide = new WalkingGuide(game, target, true);
        try {
          for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
          expect(guide.state).toBe("ready");
          guide.toggleFollow();
          for (
            let i = 0;
            i < 4200 && guide.following && distance(game.player, street) >= 0.4;
            i++
          ) {
            const move = guide.steer(0, 1, dt, false);
            game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
            if (i % 5 === 0) guide.update();
          }
        } finally {
          guide.dispose();
        }
        expect(distance(game.player, street)).toBeLessThan(0.4);
        expect(game.footSupport?.floor ?? 0).toBe(0);
        expect(Math.cos(game.view - heading(game.player, entrance))).toBeGreaterThan(0.99);
        game.faceArrival(entrance, 0, pitch);
        stop(game, 90);
        expect(campusMarketAt(game.player.x, game.player.z)).toEqual({ market, zone: "approach" });
        for (const aspect of [960 / 568, 390 / 844]) {
          const camera = new PerspectiveCamera(61, aspect, 0.065, 175);
          const chase = chaseState({ matches: false });
          for (let i = 0; i < 70; i++) follow(game, camera, chase, dt);
          camera.updateMatrixWorld(true);
          const marker = new Vector3(entrance.x, market.floor + 2.96, entrance.z).project(camera);
          expect(Math.abs(marker.x)).toBeLessThan(0.45);
          expect(Math.abs(marker.y)).toBeLessThan(0.8);
        }

        for (let i = 0; i < 700 && distance(game.player, interior) >= 0.36; i++)
          game.tick(dt, 0, 1, false, false);
        stop(game, 24);
        expect(distance(game.player, interior)).toBeLessThan(0.43);
        expect(game.height).toBeCloseTo(market.floor, 5);
        expect(campusBankAt(game.player.x, game.player.z)).toBeUndefined();
        expect(campusMarketAt(game.player.x, game.player.z)).toEqual({ market, zone: "interior" });
        game.view = heading(game.player, street);
        for (let i = 0; i < 700 && distance(game.player, street) >= 0.35; i++)
          game.tick(dt, 0, 1, false, false);
        stop(game, 24);
        expect(distance(game.player, street)).toBeLessThan(0.4);
        expect(game.relocations).toBe(relocations);
      }

      const direct = walkStart(place);
      expect(game.walkTo(direct, direct.yaw, pitch)).toBe(true);
      expect(distance(game.player, point(market.arrival))).toBeLessThan(0.03);
      expect(game.walks?.roomAt(direct.x, direct.z, game.height)).toMatchObject({
        hint: name + "入口 · 向前穿过开口",
        openAir: true,
      });
      const row = rows.find(({ building }) => building === market.hostKey)!;
      const unit = row.shops.find((unit) => unit.key === key)!;
      for (const side of [-1, 1]) {
        const u = unit.u + side * 3.25;
        const pane = point(along(row, u, shopFront));
        expect(game.walkTo(point(along(row, u, shopFront + 0.82)), market.inwardYaw)).toBe(true);
        for (let i = 0; i < 120; i++) game.tick(dt, 0, 1, false, false);
        expect(distance(game.player, pane)).toBeGreaterThan(0.32);
        expect(game.walks?.roomAt(game.player.x, game.player.z, game.height)?.hint).toContain(
          "固定玻璃",
        );
      }
    }
  });
}
