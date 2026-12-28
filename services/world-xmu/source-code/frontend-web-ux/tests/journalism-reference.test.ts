import { expect, test } from "bun:test";
import { byKey, siteById } from "../../backend-service/social-sites";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import {
  isArchivalNumberedBuilding,
  isLocationOnlyNumberedBuilding,
  numberedBuildingLocation,
  passportCollection,
} from "../src/pages/home/numbered-building-presentation";
import { residentialAreas } from "../src/pages/home/residence-areas";
import { simingWalkingArea, walkingArea } from "../src/pages/home/walking-area";
import { walkingLocation } from "../src/pages/home/walking-location";

const buildingKey = "osm-560033586";
const originalName = "思明建筑 · 33586";
const exteriorName = "新闻楼东侧 · 坡地红墙外";

test("33586 keeps its archival identity and distinct outdoor destination", () => {
  const site = byKey.get(buildingKey)!;
  const journalism = byKey.get("b382442")!;
  expect(siteById(buildingKey)).toBe(site);
  expect(site.name).toBe(originalName);
  expect(numberedBuildingLocation(site)).toBe(exteriorName);
  expect(isLocationOnlyNumberedBuilding(site)).toBe(true);
  expect(isArchivalNumberedBuilding(site)).toBe(true);
  expect(isArchivalNumberedBuilding({ ...site, name: "已确认楼名" })).toBe(false);
  expect(isArchivalNumberedBuilding(journalism)).toBe(false);

  const saved = new Set([buildingKey]);
  expect(passportCollection([site, journalism], saved)).toEqual({
    main: [journalism],
    references: [site],
    mainCollected: 0,
    referenceCollected: 1,
  });
  expect(searchPlaces("新闻楼", "").map(({ key }) => key)).toEqual([journalism.key]);
  for (const query of [originalName, "33586", "560033586", exteriorName, "坡地红墙外"]) {
    const [place] = searchPlaces(query, "");
    expect(place).toMatchObject({
      key: buildingKey,
      name: originalName,
      displayName: exteriorName,
      noStamp: true,
      access: { label: "楼外记录 · 楼名待核" },
    });
    expect(place!.origin?.url).toBe("https://www.openstreetmap.org/way/560033586");
    const target = walkTarget(place!);
    expect(target).toMatchObject({
      key: buildingKey,
      x: -367.5,
      z: 74.1,
      name: exteriorName,
      lookAt: { x: -362.9, z: 73.6 },
    });
    expect(target.entrance).toBeUndefined();
    expect(target.arrivalHint).toContain("楼名及入口待核");
  }
});

test("the campus footpath keeps the Siming label until the residential junction", () => {
  const game = new Game();
  residentialAreas(game);

  game.player = { x: -304.51, z: 56.6, yaw: 7.64 };
  const original = walkingArea(game);
  expect(original.name).toBe("白城住宅区");
  expect(walkingLocation(game, original)).toBe(simingWalkingArea);
  expect(walkingLocation(game, original, false)).toBe(original);

  game.player = { x: -305.29, z: 29.2, yaw: 6.16 };
  expect(walkingLocation(game, walkingArea(game))).toBe(simingWalkingArea);

  for (const [x, z] of [
    [-293.5, 66],
    [-278, 37],
    [-308.6, 131.5],
  ] as const) {
    game.player = { x, z, yaw: 0 };
    const area = walkingArea(game);
    expect(area.name).toBe("白城住宅区");
    expect(walkingLocation(game, area)).toBe(area);
  }
});
