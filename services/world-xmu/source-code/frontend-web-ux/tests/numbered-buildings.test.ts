import { expect, test } from "bun:test";
import { Scene } from "three";
import { sites, metres, stampRange } from "../../backend-service/social-sites";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import {
  directoryPlaces,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { Game, groundLevel } from "../src/pages/home/game";
import { inside, map } from "../src/pages/home/geography";
import { isUnverifiedBuildingName } from "../src/pages/home/numbered-building-name";
import { isLocationOnlyNumberedBuilding } from "../src/pages/home/numbered-building-presentation";
import { walkingRoute } from "../src/pages/home/walking-route";

const passport = sites.filter((site) => /^(思明|演武|凌云|海韵)建筑 · \d{5}$/.test(site.name));
const schoolDormitory = "厦门市科技中学宿舍楼";
const haiyunExteriors = [
  ["693346273", schoolDormitory, /石柱.*雨棚.*台阶/],
  ["693346274", schoolDormitory, /南侧空地.*玻璃门/],
  ["693346275", schoolDormitory, /红砖窗墙.*种植槽/],
  ["693346276", schoolDormitory, /浅色端墙.*窗台/],
  ["693346277", "厦门市科技中学高中部", /靠西的楼角.*一排窗/],
  ["693346280", "厦门市科技中学篮球场", /球场西侧朝东.*球架/],
  ["1289670438", "小白鹭艺术中心", /西侧草地朝东.*红墙.*玻璃/],
] as const;
const describedExteriors = new Set([
  ...haiyunExteriors.map(([way]) => way),
  "1587334105",
  "155906953",
  "152570674",
  "1213243560",
  "409154038",
  "1110997838",
  "156166981",
  "156166983",
  "156166984",
  "560033586",
  "560033604",
  "560033608",
  "560033610",
  "560033611",
  "560033613",
  "560033616",
  "560033624",
  "560033626",
  "560033627",
  "560033629",
  "560035889",
]);
const originalLabels = new Set(["156122783", "156122794", "1345636218"]);
const reviewed = ["33647", "33649", "35870", "35876"];

test("all 74 passport placeholders have a unique matching directory record and exterior reference", () => {
  expect(passport).toHaveLength(74);
  expect(
    directoryPlaces
      .filter(isUnverifiedBuildingName)
      .map((place) => place.key)
      .sort(),
  ).toEqual(passport.map((site) => site.key).sort());
  for (const stamp of passport) {
    expect(isUnverifiedBuildingName(stamp)).toBe(true);
    const number = stamp.name.slice(-5);
    const way = stamp.key.slice(4);
    const fullWidth = number.replace(/\d/g, (digit) => String.fromCharCode(0xff10 + Number(digit)));
    const matches = searchPlaces(number, "");
    expect(
      matches.map((p) => p.key),
      stamp.name,
    ).toEqual([stamp.key]);
    const place = matches[0]!;
    expect(searchPlaces(fullWidth, "楼宇")).toEqual([place]);
    expect(searchPlaces(stamp.name, "")).toEqual([place]);
    expect(searchPlaces(way, "")).toEqual([place]);
    expect(place).toMatchObject({ key: stamp.key, name: stamp.name, x: stamp.x, z: stamp.z });
    if (describedExteriors.has(way)) {
      expect(place.access?.label).toBe(
        way === "693346280" ? "场外查看 · 通行待核" : "楼外记录 · 楼名待核",
      );
      expect(place.noStamp).toBe(true);
      expect(place.displayName).toBeTruthy();
      expect(place.access?.hint).toContain("待核");
    } else {
      expect(place.access?.label).toBe(
        originalLabels.has(way) ? "待核名称" : "待核名称 · 楼外查看",
      );
    }
    expect(place.origin?.url).toBe("https://www.openstreetmap.org/way/" + way);
    const outline = map.buildings.find(([id]) => id === Number(way))![2];
    const start = walkStart(place);
    expect(inside(outline, start.x, start.z), stamp.name).toBe(false);
    expect(metres(stamp, { ...start, y: groundLevel(start.x, start.z) }), stamp.name).toBeLessThan(
      stampRange,
    );
  }
  expect(isUnverifiedBuildingName({ key: "b511345", name: "凌峰06" })).toBe(false);
  expect(isUnverifiedBuildingName({ key: "osm-560035871", name: "凌云建筑 · 35870" })).toBe(false);
  expect(searchPlaces("凌峰05", "")).toEqual([]);
  expect(searchPlaces("凌峰5", "")).toEqual([]);
});

test("the four Lingyun street stops route to walkable outdoor points without claiming an entrance", () => {
  const game = new Game();
  buildings(new Campus(new Scene(), game, false));
  for (const number of reviewed) {
    const place = searchPlaces(number, "")[0]!;
    const { x, z, yaw } = walkStart(place);
    const target = walkTarget(place);
    expect(target).toMatchObject({ key: place.key, x, z });
    expect(target.entrance).toBeUndefined();
    expect(target.outlineCenter).toEqual({ x: place.x, z: place.z });
    expect(place.access?.label).toBe("待核名称 · 楼外查看");
    expect(place.access?.hint).toContain("游戏内外观。");
    expect(game.solid(x, z, 0.72), place.name).toBe(false);
    const path = walkingRoute(game, target);
    let result = path.next();
    while (!result.done) result = path.next();
    expect(result.value?.at(-1), place.name).toMatchObject({ x, z });
    expect(game.walkTo({ x, z }, yaw), place.name).toBe(true);
    expect(game.player).toMatchObject({ x, z });
  }
});

test("the seven eastern Haiyun results identify game exteriors and preserve their archived search names", () => {
  const titles = new Set<string>();
  for (const [way, archive, landmark] of haiyunExteriors) {
    const place = searchPlaces(way, "楼宇")[0]!;
    const title = place.displayName!;
    const hint = place.access!.hint;
    const court = way === "693346280";
    expect(place.aliases).toContain(archive);
    expect(searchPlaces(archive, "楼宇")).toContain(place);
    expect(isLocationOnlyNumberedBuilding(place)).toBe(true);
    expect(title).toMatch(/^校外 · /);
    expect(title).not.toMatch(/\d{5}/);
    titles.add(title);
    expect(hint).toMatch(landmark);
    expect(hint).toContain("归档地图标注为" + archive);
    expect(hint).toContain(court ? "仅供场外查看" : "仅供楼外查看");
    expect(hint).not.toMatch(/西岸|对岸|来路不连通/);
    if (court) {
      expect(hint).toContain("通行标记为私人");
      expect(hint).toContain("现实开放情况待核");
    } else {
      expect(hint).toContain("现实楼名和入口待核");
    }
    const target = walkTarget(place);
    expect(target.name).toBe(title);
    expect(target.entrance).toBeUndefined();
    expect(target.outlineCenter).toEqual({ x: place.x, z: place.z });
  }
  expect(titles.size).toBe(haiyunExteriors.length);
});

test("remote numbered buildings describe missing connections without claiming they have no local route", () => {
  for (const number of ["50156", "34105"])
    expect(searchPlaces(number, "")[0]?.access?.hint).toContain(
      "部分来路不连通，可选「在此步行」。",
    );
  expect(searchPlaces("35876", "")[0]?.access?.hint).not.toContain("来路不连通");
});
