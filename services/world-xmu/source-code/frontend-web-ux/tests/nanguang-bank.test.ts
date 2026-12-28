import { expect, test } from "bun:test";
import * as T from "three";
import { buildings } from "../src/pages/home/architecture";
import { arrivalFraming } from "../src/pages/home/atlas";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { shoppingRow } from "../src/pages/home/furong-shops";
import { distance, Game, type Point } from "../src/pages/home/game";
import { map, span } from "../src/pages/home/geography";
import { nanguangHomeVisit } from "../src/pages/home/nanguang-homes";
import {
  along,
  campusBankAt,
  nanguangBank,
  nanguangBankAt,
  rows,
  shopEntrance,
  shopFront,
} from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { sanjiaPlazaPlace } from "../src/pages/home/sanjia-plaza";
import { WalkingGuide } from "../src/pages/home/walking-route";

const row = rows.find(({ building }) => building === "b382456")!;
const unit = row.shops.find(({ key }) => key === nanguangBank.key)!;
const model = map.buildings.find(([id]) => id === row.lot)!;
const centre = span(model[2]);
const asPoint = ([x, z]: [number, number]): Point => ({ x, z });
const relative = (u: number, v: number) => asPoint(along(row, unit.u + u, v));
const cameraPoint = ({ x, z }: Point, y: number) => new T.Vector3(x, y, z);
const dt = 1 / 60;

function head(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function walk(game: Game, target: Point) {
  for (let i = 0; i < 800; i++) {
    const gap = distance(game.player, target);
    if (gap < 0.045) break;
    game.view = head(game.player, target);
    game.tick(1 / 60, 0, Math.min(1, gap * 3), false, false);
  }
  for (let i = 0; i < 22; i++) game.tick(1 / 60, 0, 0, false, false);
}

function fixture(high: boolean) {
  const scene = new T.Scene();
  const game = new Game();
  const campus = new Campus(scene, game, high);
  shoppingRow(campus, row, terrainHeight(centre.x, centre.z), model[1]);
  const position = (p: Point) =>
    game.restore({
      ...game.snapshot(),
      player: { ...p, yaw: nanguangBank.inwardYaw },
      view: nanguangBank.inwardYaw,
    });
  return { scene, game, position };
}

test("350 has a distinct entrance, aliases and simulation note", () => {
  const entry = shopEntrance(nanguangBank.key)!;
  expect(entry).toMatchObject({
    walk: nanguangBank.arrival,
    look: nanguangBank.door,
    noStamp: true,
    junction: { stop: asPoint(nanguangBank.street) },
    access: { label: "游戏大厅入口", hint: expect.stringContaining("现实门位及开放待核") },
  });
  expect(entry.aliases).toContain("中国银行厦门三家村支行");
  expect(entry.aliases).toContain("中行厦门三家村支行");
  expect(entry.aliases).not.toContain("南光六连廊");
  expect(shopEntrance("b382456")).toBeUndefined();
  expect(nanguangBankAt(...along(row, 4.5, 5))).toBeUndefined();
});

test("351 and 352 use their own modeled doorway axes and branch names", () => {
  const game = new Game();
  buildings(new Campus(new T.Scene(), game, false));
  // World coordinates checked against the stair and glass opening on each façade.
  const branches = [
    {
      key: "p389958",
      name: "中国建设银行厦门南光支行",
      hostKey: "b389914",
      fascia: "蓝色建行门头",
      street: { x: -354.0938, z: -80.0652 },
      arcade: { x: -353.0345, z: -75.4348 },
      door: { x: -352.3877, z: -72.6079 },
      inside: { x: -352.2539, z: -72.023 },
    },
    {
      key: "p389959",
      name: "中国工商银行（三家村支行）",
      hostKey: "b389897",
      fascia: "红色工行门头",
      street: { x: -369.2933, z: -87.9385 },
      arcade: { x: -370.2343, z: -92.5944 },
      door: { x: -370.8087, z: -95.4369 },
      inside: { x: -370.9276, z: -96.025 },
    },
  ];
  for (const { key, name, hostKey, fascia, street, arcade, door, inside } of branches) {
    const entry = shopEntrance(key)!;
    expect(distance(asPoint(entry.walk), arcade)).toBeLessThan(0.01);
    expect(distance(asPoint(entry.look), door)).toBeLessThan(0.01);
    expect(entry).toMatchObject({
      noStamp: true,
      junction: { route: "导航到银行台阶", direct: "从银行门前步行" },
      access: { label: "游戏大厅入口" },
    });
    expect(distance(entry.junction!.stop, street)).toBeLessThan(0.01);
    expect(entry.access.hint).toContain(`面向${fascia}，沿台阶走到两侧固定玻璃之间的开口。`);
    expect(entry.access.hint).toContain("现实门位及开放待核");

    const place = searchPlaces(name, "").find((result) => result.key === key)!;
    const target = walkTarget(place);
    const yaw = head(street, door);
    expect(target.name).toBe(name);
    expect(distance(target.entrance!, door)).toBeLessThan(0.01);
    expect(walkStart(place).yaw).toBeCloseTo(yaw, 3);
    expect(game.walkTo(arcade, yaw)).toBe(true);
    expect(game.walks?.roomAt(arcade.x, arcade.z, game.height)).toMatchObject({
      openAir: true,
      hint: "游戏大厅入口 · 向前穿过开口",
    });
    expect(campusBankAt(street.x, street.z)).toMatchObject({
      bank: { key, name, hostKey },
      zone: "approach",
    });
    expect(campusBankAt(inside.x, inside.z)).toMatchObject({
      bank: { key, name, hostKey },
      zone: "interior",
    });
  }
});

for (const high of [false, true]) {
  const tier = high ? "high" : "low";
  test(`350 ${tier} · follow either approach to the bank steps and walk straight to the counter`, () => {
    const game = new Game();
    buildings(new Campus(new T.Scene(), game, high));
    const bank = searchPlaces(nanguangBank.name, "").find(({ key }) => key === nanguangBank.key)!;
    const street = asPoint(nanguangBank.street);
    const door = asPoint(nanguangBank.door);
    const counter = asPoint(nanguangBank.counter);
    const target = walkTarget(bank);
    expect(walkTarget(bank, true)).toMatchObject({
      ...asPoint(nanguangBank.arrival),
      entrance: door,
    });
    expect(target).toMatchObject({ ...street, entrance: asPoint(nanguangBank.arrival) });
    for (const [x, z] of [sanjiaPlazaPlace.walk, nanguangHomeVisit("b382456")!.walk]) {
      expect(game.walkTo({ x: x!, z: z! }, 0)).toBe(true);
      const relocations = game.relocations;
      const guide = new WalkingGuide(game, target, true);
      try {
        for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
        expect(guide.state).toBe("ready");
        guide.toggleFollow();
        for (let i = 0; i < 3600 && guide.following && distance(game.player, street) >= 0.4; i++) {
          const move = guide.steer(0, 1, dt, false);
          game.tick(dt, move?.x ?? 0, move?.y ?? 1, false, false);
          if (i % 5 === 0) guide.update();
        }
      } finally {
        guide.dispose();
      }
      expect(distance(game.player, street)).toBeLessThan(0.4);
      expect(game.footSupport?.floor ?? 0).toBe(0);
      const frame = arrivalFraming(target.key, game.firstPerson, target.pitch);
      game.faceArrival(target.entrance!, frame.offset, frame.pitch ?? 0);
      for (let i = 0; i < 90; i++) game.tick(dt, 0, 0, false, false);
      for (let i = 0; i < 600 && distance(game.player, counter) >= 0.35; i++)
        game.tick(dt, 0, 1, false, false);
      for (let i = 0; i < 22; i++) game.tick(dt, 0, 0, false, false);
      expect(distance(game.player, counter)).toBeLessThan(0.4);
      expect(nanguangBankAt(game.player.x, game.player.z)).toBe("interior");
      expect(game.height).toBeCloseTo(nanguangBank.floor, 5);
      expect(game.relocations).toBe(relocations);
    }

    const start = walkStart(bank);
    const frame = arrivalFraming(bank.key, game.firstPerson, bank.pitch);
    const relocations = game.relocations;
    expect(game.walkTo(start, start.yaw - frame.offset, frame.pitch)).toBe(true);
    expect(distance(game.player, asPoint(nanguangBank.arrival))).toBeLessThan(0.03);
    expect(game.height).toBeCloseTo(nanguangBank.floor, 5);
    expect(nanguangBankAt(game.player.x, game.player.z)).toBe("approach");
    expect(game.relocations).toBe(relocations + 1);
  });

  test(`350 ${tier} · walk from the street to the counter and return through the same opening`, () => {
    const { game, scene, position } = fixture(high);
    position(asPoint(nanguangBank.street));
    const initial = game.relocations;
    const room = () => game.walks!.roomAt(game.player.x, game.player.z, game.height);
    function reach(point: [number, number], zone: "approach" | "interior") {
      walk(game, asPoint(point));
      expect(distance(game.player, asPoint(point))).toBeLessThan(0.07);
      expect(nanguangBankAt(game.player.x, game.player.z)).toBe(zone);
      expect(game.relocations).toBe(initial);
    }
    reach(nanguangBank.arrival, "approach");
    expect(room()).toMatchObject({ openAir: true, hint: expect.stringContaining("向前穿过开口") });
    reach(nanguangBank.inside, "interior");
    reach(nanguangBank.counter, "interior");
    expect(game.height).toBeCloseTo(nanguangBank.floor, 5);
    expect(room()?.openAir).toBeUndefined();
    expect(room()?.hint).toContain("前方柜台");

    const glass = scene.getObjectByName(row.label + " · 玻璃") as T.Mesh;
    expect(glass.material).toMatchObject({ transparent: true });
    const eye = cameraPoint(game.player, game.height + 1.65);
    for (const side of [-1, 1]) {
      const panel = cameraPoint(relative(side * 3.25, shopFront), eye.y);
      const ray = panel.clone().sub(eye);
      const length = ray.length();
      const hit = new T.Raycaster(eye, ray.normalize(), 0, length + 0.1).intersectObject(glass)[0];
      expect(hit?.distance).toBeCloseTo(length, 3);
    }
    const exit = cameraPoint(asPoint(nanguangBank.door), eye.y).sub(eye);
    expect(
      new T.Raycaster(eye, exit.clone().normalize(), 0, exit.length() + 0.1).intersectObject(glass),
    ).toHaveLength(0);

    reach(nanguangBank.inside, "interior");
    reach(nanguangBank.arrival, "approach");
    walk(game, asPoint(nanguangBank.street));
    expect(distance(game.player, asPoint(nanguangBank.street))).toBeLessThan(0.07);
    expect(game.relocations).toBe(initial);
  });

  test(`350 ${tier} · both fixed panes block the player and direct them to the opening`, () => {
    const { game, position } = fixture(high);
    for (const side of [-1, 1]) {
      position(relative(side * 3.25, shopFront + 0.8));
      for (let frame = 0; frame < 180; frame++) game.tick(1 / 60, 0, 1, false, false);
      expect(nanguangBankAt(game.player.x, game.player.z)).toBe("approach");
      expect(distance(game.player, relative(side * 3.25, shopFront))).toBeGreaterThan(0.32);
      expect(game.walks!.roomAt(game.player.x, game.player.z, game.height)).toMatchObject({
        openAir: true,
        hint: expect.stringContaining("固定玻璃"),
      });
    }
  });
}
