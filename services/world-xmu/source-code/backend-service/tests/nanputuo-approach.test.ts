import { expect, test } from "bun:test";
import { nanputuoApproach, nanputuoIndex, nanputuoKey } from "../landmarks";
import { simingSites } from "../social-server";
import { around, byKey, legacySites, siteById } from "../social-sites";

const foot = {
  yaw: 0,
  speed: 0,
  skin: 0,
  avatar: "changfeng",
  mode: "foot",
  electric: false,
} as const;
const lakeOutline = "osm-1520559235";
const hallOutline = "osm-164548745";
const westOutline = "osm-1520559236";

// Player positions in the reviewer’s 03-D walk from the pond to the west tower.
const positions = [
  { x: -855.14, z: -639.7, y: 9, label: "池畔", outline: lakeOutline },
  { x: -837.88, z: -636.05, y: 10, label: "池畔", outline: lakeOutline },
  { x: -831.37, z: -662.06, y: 10, label: "池畔", outline: lakeOutline },
  { x: -827.18, z: -671.43, y: 10, label: "前场", outline: lakeOutline },
  { x: -844.17, z: -679.7, y: 11, label: "前场", outline: hallOutline },
  { x: -854.12, z: -684.55, y: 11, label: "山门台阶", outline: hallOutline },
  { x: -854.29, z: -695.63, y: 12, label: "山门台阶", outline: hallOutline },
  { x: -869.02, z: -683.8, y: 11, label: "西侧塔前", outline: westOutline },
  { x: -883.78, z: -679.59, y: 11, label: "西侧塔前", outline: westOutline },
];

test("the recorded temple approach uses one passport site locally and on the campus API", () => {
  for (const { label, outline, ...point } of positions) {
    expect(nanputuoApproach(point.x, point.z)?.label).toBe("南普陀寺 · " + label);
    const matches = around(point).map(({ site }) => site.key);
    expect(matches[0]).toBe(nanputuoKey);
    expect(matches).not.toContain(outline);
    expect(simingSites.near(nanputuoKey, { ...foot, ...point })).toBe(true);
    expect(simingSites.near(outline, { ...foot, ...point })).toBe(false);
  }
});

test("grass, water, the bus stop and numbered destinations lie outside the temple discovery area", () => {
  for (const [x, z] of [
    [-834.83, -593.66],
    [-852, -659],
    [-774.9, -539.4],
  ] as const) {
    expect(nanputuoApproach(x, z)).toBeUndefined();
    expect(around({ x, y: 10, z }).map(({ site }) => site.key)).not.toContain(nanputuoKey);
  }
  const names = ["凌云建筑 · 59235", "凌云建筑 · 48745", "凌云建筑 · 59236"];
  for (const [i, key] of [lakeOutline, hallOutline, westOutline].entries()) {
    const site = siteById(key)!;
    const { walkX: x, walkZ: z } = site;
    expect(simingSites.name(key)).toBe(names[i]!);
    expect(nanputuoApproach(x, z)).toBeUndefined();
    expect(around({ x, y: 10, z }).some((match) => match.site === site)).toBe(true);
    expect(simingSites.near(key, { ...foot, x, y: 10, z })).toBe(true);
  }
});

test("the existing map arrival and the reviewed stair approach share the saved temple key", () => {
  expect(legacySites[nanputuoIndex]).toBe("stop-3");
  const site = byKey.get(nanputuoKey)!;
  expect(site.name).toBe("南普陀寺");
  expect(around({ x: site.walkX, z: site.walkZ, y: 9 })[0]?.site).toBe(site);
  const point = { x: -855.28, z: -683.12 };
  expect(around({ ...point, y: 10 })[0]?.site).toBe(site);
  expect(around({ ...point, y: site.ceiling + 1 }).some((match) => match.site === site)).toBe(
    false,
  );
});
