import { expect, test } from "bun:test";
import { simingSites } from "../../backend-service/social-server";
import { around, siteById } from "../../backend-service/social-sites";
import { directoryPlaces, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import {
  haiyunBlockReference,
  haiyunBlockTarget,
} from "../src/pages/home/haiyun-block-presentation";
import {
  isPassportReference,
  passportArrivalSite,
  passportCandidates,
} from "../src/pages/home/passport-approach";

function walkPose(game: Game, x: number, z: number) {
  game.player = { x, z, yaw: 0 };
  return {
    x,
    z,
    y: game.height,
    yaw: 0,
    speed: 0,
    mode: "foot",
    avatar: "lanyu",
    skin: 0,
    electric: false,
  } as const;
}

test("six exterior walks and codes resolve to their original passport keys", () => {
  const game = new Game();
  for (const [key, code, falseX, falseZ] of [
    ["seaside-N03", "N03", 944.01, 167.56],
    ["seaside-N10", "P488", 752.74, 439.7],
    ["seaside-N11", "P489", 722.08, 461.59],
    ["east-1", "P437", 887.77, 471.58],
    ["east-3", "P438", 825.58, 490.77],
    ["east-5", "P439", 789.99, 416.87],
  ] as const) {
    const place = searchPlaces(code, "").find((entry) => entry.key === key);
    expect(place, code).toBeDefined();
    const target = walkTarget(place!);
    const site = siteById(key)!;
    expect(siteById(code), code).toBe(site);
    expect(haiyunBlockReference(key)?.aliases, code).toContain(site.name);
    expect([place!.kind, place!.x, place!.z], code).toEqual([site.kind, site.x, site.z]);
    expect([site.walkX, site.walkZ], code).toEqual([target.x, target.z]);
    const point = walkPose(game, target.x, target.z);
    const matches = around(point).map(({ site }) => site);
    expect(passportCandidates(game, matches, key).preferred, code).toBe(site);
    expect(simingSites.near(key, point), code).toBe(true);
    expect(simingSites.near(key, { ...point, mode: "bike" }), code).toBe(false);

    const outside = walkPose(game, falseX, falseZ);
    expect(
      around(outside).map(({ site }) => site),
      code,
    ).not.toContain(site);
    expect(simingSites.near(key, outside), code).toBe(false);
    const stale = passportCandidates(game, [site], key);
    expect(stale.sites, code).toEqual([]);
    expect(passportArrivalSite(key, stale.sites), code).toBeUndefined();
  }
});

test("a wall within the exterior stamp area suppresses a cached client prompt", () => {
  const game = new Game();
  const key = "seaside-N11";
  const { x, z } = haiyunBlockTarget(key)!;
  const site = siteById(key)!;
  const point = walkPose(game, x + 1.65, z);
  expect(around(point).map(({ site }) => site)).toContain(site);
  expect(passportCandidates(game, [site]).preferred).toBe(site);
  game.obstacles = [{ x: x + 0.8, z, w: 0.2, d: 6, height: 2 }];
  expect(passportCandidates(game, [site]).sites).toEqual([]);
});

test("C309 and C311 aliases link to their original hosts without awarding their stamps", () => {
  const game = new Game();
  for (const [key, hostKey] of [
    ["p1585150", "haiyun-1"],
    ["p396366", "b390018"],
  ] as const) {
    const ref = directoryPlaces.find((place) => place.key === key)!;
    const host = siteById(hostKey)!;
    expect(siteById(key)).toBe(host);
    expect(isPassportReference(key)).toBe(true);
    const { x, z } = walkTarget(ref);
    const point = walkPose(game, x, z);
    expect(simingSites.near(key, point)).toBe(false);
    expect(simingSites.near(hostKey, point)).toBe(false);
    expect(passportCandidates(game, [host], key).sites).toEqual([]);
    expect(passportCandidates(game, [host]).sites).toEqual([]);
    expect(passportArrivalSite(key, [host])).toBeUndefined();
    const door = walkPose(game, host.walkX, host.walkZ);
    expect(simingSites.near(hostKey, door)).toBe(true);
    expect(passportCandidates(game, [host]).sites).toContain(host);
    const hostPlace = directoryPlaces.find((place) => place.key === hostKey)!;
    const entrance = walkTarget(hostPlace).entrance!;
    expect(simingSites.near(hostKey, walkPose(game, entrance.x, entrance.z))).toBe(true);
  }
});
