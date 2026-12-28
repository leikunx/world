import { expect, test } from "bun:test";
import { Color, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { furongCanteen } from "../src/pages/home/dining";
import { furongStorefront, furongStorefronts } from "../src/pages/home/furong-storefront-plan";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { walkClear } from "../src/pages/home/walking-route";

const point = ([x, z]: [number, number]) => ({ x, z });

function model(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  const signs: { text: string; x: number; z: number; yaw: number }[] = [];
  campus.sign = (text, u, _y, v, _w, _h, _bg, _fg, angle = 0) => {
    signs.push({ text, ...campus.project(u, v), yaw: campus.axis + angle });
  };
  campus.lot = "OSM 560033614";
  furongCanteen(campus);
  return { campus, game, signs };
}

test("two historical storefronts face different sides of the dining-hall corner", () => {
  const { campus, signs } = model(false);
  const [blue, orange] = furongStorefronts;
  expect(furongStorefront("p391212")).toBe(blue);
  expect(furongStorefront("场所-405")).toBe(orange);
  expect(blue.label).toBe("历史门面 · 仅外观");
  expect(orange.label).toBe(blue.label);
  expect(blue.description).toContain("当前营业情况待核");
  expect(orange.description).toContain("店名和当前营业情况待核");
  expect(orange.yaw - blue.yaw).toBeCloseTo(Math.PI / 2, 10);
  expect(signs.some(({ text }) => text === "校园服务")).toBe(false);

  for (const [front, title, cloth] of [
    [blue, "中国电信", "#125287"],
    [orange, "茶饮店", "#cf7941"],
  ] as const) {
    const sign = signs.find(({ text }) => text === title)!;
    expect(sign.yaw).toBe(front.yaw);
    expect(Math.hypot(sign.x - front.look[0], sign.z - front.look[1])).toBeLessThan(0.1);
    const tint = new Color(cloth);
    const awning = campus.bins.get(campus.block)!.find(({ color }) => color.equals(tint));
    const depth = new Vector3().setFromMatrixScale(awning!.matrix).z;
    expect(depth).toBeCloseTo(front === blue ? 1.18 : 1.66, 5);
  }
});

for (const high of [false, true]) {
  test(`the two public approaches reach the glass and allow a return, high=${high}`, () => {
    const { campus, game } = model(high);
    const [blue, orange] = furongStorefronts;
    const west = campus.project(-6.44, 39.4);
    const corner = campus.project(23.6, 39.4);
    const east = campus.project(27.4, 39.4);
    for (const [a, b] of [
      [west, point(blue.walk)],
      [point(blue.walk), corner],
      [corner, east],
      [corner, point(orange.walk)],
    ] as const) {
      expect(walkClear(game, a, b)).toBe(true);
      expect(walkClear(game, b, a)).toBe(true);
    }
    for (const [u, v] of [
      [7.8, 37.12],
      [17.4, 37.12],
      [21.12, 26.2],
      [21.12, 33.31],
    ] as const) {
      const p = campus.project(u, v);
      expect(game.solid(p.x, p.z, 0.34)).toBe(true);
    }

    for (const front of furongStorefronts) {
      const start = point(front.walk);
      const door = point(front.look);
      expect(game.solid(start.x, start.z, 0.34)).toBe(false);
      expect(game.walkTo(start, -front.yaw, front.pitch)).toBe(true);
      expect(game.height).toBeCloseTo(terrainHeight(start.x, start.z), 4);
      for (let i = 0; i < 180; i++) game.tick(1 / 60, 0, 1, false, false);
      const distanceToDoor = Math.hypot(game.player.x - door.x, game.player.z - door.z);
      expect(distanceToDoor).toBeGreaterThanOrEqual(0.34);
      expect(distanceToDoor).toBeLessThan(0.58);
      expect(game.solid(door.x, door.z, 0.34)).toBe(true);
      for (let i = 0; i < 67; i++) game.tick(1 / 60, 0, -1, false, false);
      expect(Math.hypot(game.player.x - door.x, game.player.z - door.z)).toBeGreaterThan(2.4);
    }
  });
}
