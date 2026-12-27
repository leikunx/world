import { expect, test } from "bun:test";
import { Scene } from "three";
import { byKey, metres, stampRange } from "../../backend-service/social-sites";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkStart, walkTarget, type Place } from "../src/pages/home/campus-index";
import { campusGates } from "../src/pages/home/campus-gates";
import { Game, groundLevel } from "../src/pages/home/game";
import { inside, map } from "../src/pages/home/geography";
import { walkingRoute } from "../src/pages/home/walking-route";

const numbers = [
  ["48750", 164548750],
  ["48747", 164548747],
  ["01205", 1593601205],
  ["35878", 560035878],
  ["35882", 560035882],
  ["35883", 560035883],
  ["01206", 1593601206],
  ["48749", 164548749],
  ["33663", 560033663],
] as const;

function withBuildings() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  buildings(campus);
  campusGates(campus);
  return game;
}

function expectExteriorRoute(game: Game, place: Place) {
  const { x, z, yaw } = walkStart(place);
  const target = walkTarget(place);
  expect(target).toMatchObject({ key: place.key, x, z });
  expect(target.entrance).toBeUndefined();
  expect(game.solid(x, z, 0.72)).toBe(false);
  const route = walkingRoute(game, target);
  let result = route.next();
  while (!result.done) result = route.next();
  expect(result.value?.at(-1)).toMatchObject({ x, z });
  expect(game.walkTo({ x, z }, yaw)).toBe(true);
  expect(game.player).toMatchObject({ x, z });
}

test("review 04 building IDs match one searchable exterior with its prior passport identity", () => {
  const game = withBuildings();
  for (const [number, way] of numbers) {
    const key = `osm-${way}`;
    const stamp = byKey.get(key)!;
    const hits = searchPlaces(number, "楼宇");
    expect(hits.map((place) => place.key)).toEqual([key]);
    const [place] = hits as [Place];
    expect(place.name).toBe(`凌云建筑 · ${number}`);
    expect(place.name).toBe(stamp.name);
    expect(searchPlaces(stamp.name, "")).toEqual([place]);
    expect(searchPlaces(String(way), "")).toEqual([place]);
    expect(place.access?.label).toBe("待核名称 · 楼外查看");
    expect(place.access?.hint).toMatch(/^游戏内外观。/);
    const outline = map.buildings.find(([id]) => id === way)![2];
    const { x, z } = walkStart(place);
    expect(inside(outline, x, z)).toBe(false);
    expect(metres(stamp, { x, z, y: groundLevel(x, z) })).toBeLessThan(stampRange);
    expectExteriorRoute(game, place);
  }
});

test("the historical back gate query finds an explicitly provisional gate east of the stairs", () => {
  const results = searchPlaces("五老峰后门", "");
  expect(results.map((place) => place.key)).toEqual(["g-hill"]);
  const [gate] = results as [Place];
  expect(gate).toMatchObject({
    name: "山道闸门",
    displayName: "山道闸门 · 五老峰后门待核",
    access: { label: "位置待核 · 门外查看" },
    x: -201.2,
    z: -806.1,
    view: "?gate=hill",
  });
  expect(byKey.has(gate.key)).toBe(false);
  expectExteriorRoute(withBuildings(), gate);
});
