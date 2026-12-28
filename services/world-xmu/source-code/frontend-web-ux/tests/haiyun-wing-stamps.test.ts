import { expect, test } from "bun:test";
import { simingSites } from "../../backend-service/social-server";
import { around, siteById } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import { haiyunDiningTarget } from "../src/pages/home/haiyun-dining-address";
import {
  haiyunWingStampApproach,
  haiyunWingStampAt,
  isHaiyunWingStamp,
} from "../src/pages/home/haiyun-wing-stamps";
import { haiyunWings } from "../src/pages/home/haiyun-wings";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";

const homes = haiyunWings.map(({ key }) => key);

test("the six closed porch approaches only qualify for their own existing wing stamp", () => {
  const poses = [
    ["haiyun-5", 1039.61, -435.99], // 302, primary porch
    ["hy-26", 1048.47, -427.46], // P420, opposite porch
    ["haiyun-16", 1122.42, -417.97], // 313, navigation stop
    ["haiyun-16", 1121.61, -419.38], // 313, closer to the steps
    ["hy-11", 1124.95, -413.48], // P414, edge of the opposite porch
    ["haiyun-17", 1091.5, -467.3], // 314, primary porch
    ["hy-13", 1099.2, -459.11], // P415, opposite porch
  ] as const;
  for (const [expected, x, z] of poses) {
    expect(homes.filter((key) => haiyunWingStampApproach(key, x, z))).toEqual([expected]);
    expect(haiyunWingStampAt(x, z)).toBe(expected);
  }
  for (const {
    key,
    block: [x, z],
    approach,
  } of haiyunWings) {
    expect(isHaiyunWingStamp(key)).toBe(true);
    expect(siteById(key)?.key).toBe(key);
    expect(haiyunWingStampAt(approach.x, approach.z)).toBe(key);
    expect(haiyunWingStampApproach(key, x, z)).toBe(false);
  }
});

test("the rear balconies, gallery exits and street references do not grant wing stamps", () => {
  for (const [x, z] of [
    [953.69, -499.11], // P416, near the exterior wall
    [942.19, -512.76], // C309, AED building reference
    [974.09, -477.97], // 300, lawn outside the courtyard
    [1059.75, -412.91], // P420, behind the south wing
    [1137.04, -395.74], // P414, behind the south wing
    [1113.07, -441.76], // P415, behind the south wing
    [1124.75, -480.91], // 17 courtyard gallery exit
    [1148.04, -439.81], // C303, building exterior reference
    [1161.54, -409.78], // 16 eastern street
  ] as const) {
    expect(haiyunWingStampAt(x, z)).toBeUndefined();
    expect(homes.some((key) => haiyunWingStampApproach(key, x, z))).toBe(false);
  }
  for (const { primary, related, approach, name } of haiyunWings) {
    if (!primary || !related) continue;
    const opposite = haiyunWings.find((wing) => wing.key === related.key)!;
    const x = (approach.x + opposite.approach.x) / 2;
    const z = (approach.z + opposite.approach.z) / 2;
    expect(haiyunWingStampAt(x, z), name).toBeUndefined();
  }
});

test("098 has one stamp on both door approaches and inside the modeled hall", () => {
  const key = "b390040";
  expect(siteById("p389991")?.key).toBe(key);
  expect(isHaiyunWingStamp(key)).toBe(true);
  for (const [x, z] of [
    [1083.8, -336.59], // right doorway paving
    [1049.7, -337.68], // outside the left doorway after crossing the hall
    [1084.53, -348.71], // drinks refrigerators
    [1068.19, -356.16], // glass prep room
  ] as const) {
    expect(haiyunWingStampAt(x, z)).toBe(key);
  }
  const arrival = haiyunDiningTarget(key)!;
  for (const dx of [-0.55, 0, 0.55]) {
    for (const dz of [-0.55, 0, 0.55]) {
      expect(haiyunWingStampAt(arrival.x + dx, arrival.z + dz)).toBe(key);
    }
  }
});

test("098 does not grant a stamp from the forecourt lawn, rear street or another venue", () => {
  for (const [x, z] of [
    [1080.9, -330.84], // previous arrival off to the side
    [1082.55, -333.33], // still on grass despite facing the door
    [1067.95, -312.96], // far forecourt
    [1067, -336.5], // in front of the closed central facade
    [1061.34, -375.4], // rear street
    [1084, -265.75], // outside the library
    [1271, -456], // second dining hall
  ] as const) {
    expect(haiyunWingStampAt(x, z)).toBeUndefined();
    expect(haiyunWingStampApproach("b390040", x, z)).toBe(false);
  }
  expect(isHaiyunWingStamp("b390043")).toBe(false);
});

test("the server and passport prompt agree on the current porch or dining entrance", () => {
  const game = new Game();
  const managed = [...homes, "b390040"].map((key) => siteById(key)!);
  const keys = (sites: typeof managed) =>
    sites.filter(({ key }) => isHaiyunWingStamp(key)).map(({ key }) => key);
  const guidedArrivals = haiyunWings
    .filter(({ number }) => number === 1 || number === 3)
    .map(
      ({ key, approach, block: [, , yaw] }) =>
        [approach.x + Math.sin(yaw) * 0.399, approach.z + Math.cos(yaw) * 0.399, key] as const,
    );
  const cases = [
    ...guidedArrivals,
    [953.69, -499.11, undefined],
    [942.19, -512.76, undefined],
    [974.09, -477.97, undefined],
    [1048.47, -427.46, "hy-26"],
    [1122.42, -417.97, "haiyun-16"],
    [1099.2, -459.11, "hy-13"],
    [1049.7, -337.68, "b390040"],
    [1059.75, -412.91, undefined],
    [1148.04, -439.81, undefined],
    [1080.9, -330.84, undefined],
  ] as const;
  for (const [x, z, expected] of cases) {
    game.player = { x, z, yaw: 0 };
    const point = {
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
    const nearby = around(point).map(({ site }) => site);
    const expectedKeys = expected ? [expected] : [];
    expect(keys(nearby)).toEqual(expectedKeys);
    expect(keys(managed.filter(({ key }) => simingSites.near(key, point)))).toEqual(expectedKeys);

    // A cached neighbourhood may still contain the previous porch's stamp.
    const cached = [...new Set([...nearby, ...managed])];
    const current = passportCandidates(game, cached);
    expect(keys(current.sites)).toEqual(expectedKeys);
    if (expected) expect(current.preferred?.key).toBe(expected);
    for (const site of managed) {
      expect(passportArrivalSite(site.key, current.sites)).toBe(
        site.key === expected ? site : undefined,
      );
    }
    game.biking = true;
    expect(keys(passportCandidates(game, cached).sites)).toEqual([]);
    game.biking = false;
  }
});
