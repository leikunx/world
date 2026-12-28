import { expect, test } from "bun:test";
import { around, metres, siteById, sites } from "../../backend-service/social-sites";
import { northMeeting } from "../src/pages/home/north-meetings";
import { isNorthStamp, northStampApproach, northStampAt } from "../src/pages/home/north-stamps";
import { terrainHeight } from "../src/pages/home/relief";

const facing = (x: number, z: number, lookX: number, lookZ: number) =>
  Math.atan2(lookX - x, z - lookZ);

function candidates(x: number, z: number) {
  return around({ x, z, y: terrainHeight(x, z) }).map(({ site }) => site.key);
}

test("each original north stamp matches the model meeting entrance and its view", () => {
  const keyed = sites.filter(({ key }) => key.startsWith("north-"));
  expect(keyed).toHaveLength(13);
  for (const [index, site] of keyed.entries()) {
    expect(site.key).toBe("north-" + index);
    const { x, z, lookX, lookZ } = northMeeting(index)!;
    const view = facing(x, z, lookX, lookZ);
    expect(isNorthStamp(site.key)).toBe(true);
    expect(northStampApproach(site.key, x, z)).toBe(true);
    expect(northStampAt(x, z, view)).toBe(site.key);
    expect(northStampAt(x, z, view - 4 * Math.PI)).toBe(site.key);
    expect(northStampAt(x, z, view + Math.PI)).toBeUndefined();
    expect(candidates(x, z)).toContain(site.key);
    expect(metres(site, { x, z, y: terrainHeight(x, z) })).toBeLessThanOrEqual(18);
  }
  expect(isNorthStamp("stop-17")).toBe(false);
  expect(isNorthStamp("north-13")).toBe(false);
});

test("looking at the fourth entrance in the shared drive never grants the nearer fifth tower", () => {
  const x = 922.16;
  const z = -314.87;
  const fifth = northMeeting(4)!;
  expect(northStampApproach("north-3", x, z)).toBe(true);
  expect(northStampApproach("north-4", x, z)).toBe(false);
  expect(northStampAt(x, z, -6.46835452402612)).toBe("north-3");
  expect(northStampAt(x, z, facing(x, z, fifth.lookX, fifth.lookZ))).toBeUndefined();
  expect(northStampAt(922.86, -310.65, -3.678)).toBeUndefined();
});

test("the eighth entrance follows the review camera while the avatar faces across it", () => {
  const x = 854.08;
  const z = -269.66;
  expect(northStampAt(x, z, -0.3183545240261184)).toBe("north-7");
  expect(northStampAt(x, z, -20.57)).toBeUndefined();
});

test("observed porches qualify while recorded rear windows and gate poses do not", () => {
  for (const [index, x, z] of [
    [0, 848.45, -387.8],
    [1, 828.59, -346.71],
    [2, 845.03, -309.86],
    [6, 893.82, -355.53],
    [7, 854.08, -269.66],
    [9, 1024.84, -187.72],
    [12, 809.61, -407.95],
  ] as const) {
    const { lookX, lookZ } = northMeeting(index)!;
    expect(northStampAt(x, z, facing(x, z, lookX, lookZ))).toBe("north-" + index);
  }
  for (const [x, z, key] of [
    [847.65, -293.24, "north-7"],
    [851.78, -249.9, "north-8"],
    [1042.73, -157.37, "north-11"],
    [901, -250.56, "north-8"],
  ] as const) {
    expect(northStampApproach(key, x, z)).toBe(false);
  }
  const guide = siteById("haiyun-housing")!;
  expect(candidates(845.03, -309.86)).toContain(guide.key);
  expect(northStampApproach(guide.key, 845.03, -309.86)).toBe(true);
  expect(northStampApproach(guide.key, 847.65, -293.24)).toBe(false);
  expect(northStampAt(902.75, -234.85, 0)).toBeUndefined();
});
