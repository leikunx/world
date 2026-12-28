import { expect, test } from "bun:test";
import { byKey, sites } from "../../backend-service/social-sites";
import { searchPlaces } from "../src/pages/home/campus-index";
import {
  isLocationOnlyNumberedBuilding,
  numberedBuildingReference,
  passportCollection,
} from "../src/pages/home/numbered-building-presentation";

const records = [
  ["osm-156166981", "逸夫楼东南侧 · 草地窗墙外", -614.6, -331.9],
  ["osm-156166983", "湖岸步道旁 · 红砖短楼外", -594.7, -314.6],
  ["osm-156166984", "芙蓉3西南侧 · 草地窗墙外", -589.1, -354.3],
  ["osm-560033624", "凌云3东北侧 · 高挡墙外", -221.7, -358.4],
  ["osm-560033626", "凌云2东北坡 · 红砖楼外", -302.9, -385.5],
  ["osm-560033627", "凌云3西北坡 · 浅墙折角外", -268, -385.9],
  ["osm-560033629", "勤业餐厅东侧 · 坡地楼外", -424.7, -425.8],
  ["osm-560035889", "凌云4东侧 · 弯道路口", -300.1, -568],
] as const;

test("eight numbered clues keep the original passport records and search by both names", () => {
  const legacy = new Set(records.map(([key]) => key));
  const progress = passportCollection(sites, legacy);
  expect(progress.references).toHaveLength(74);
  expect(progress.referenceCollected).toBe(legacy.size);
  expect(progress.mainCollected).toBe(0);

  for (const [key, displayName, walkX, walkZ] of records) {
    const site = byKey.get(key)!;
    const reference = numberedBuildingReference(site)!;
    expect(site).toMatchObject({ key, walkX, walkZ });
    expect(progress.references).toContain(site);
    expect(isLocationOnlyNumberedBuilding(site)).toBe(true);
    expect(reference.displayName).toBe(displayName);
    expect(reference.hint).toContain("待核");
    for (const query of [
      site.name,
      key.slice(-5),
      key.slice(4),
      displayName,
      ...reference.aliases,
    ]) {
      const place = searchPlaces(query, "").find((result) => result.key === key)!;
      expect(place).toMatchObject({
        key,
        name: site.name,
        displayName,
        noStamp: true,
        access: { label: "楼外记录 · 楼名待核", hint: reference.hint },
      });
    }
  }
});

test("an exact building name excludes neighboring clues until the direction is specified", () => {
  for (const [name, clue, key] of [
    ["逸夫楼", "逸夫楼东南", "osm-156166981"],
    ["勤业餐厅", "勤业餐厅东侧", "osm-560033629"],
    ["芙蓉3", "芙蓉三西南", "osm-156166984"],
  ] as const) {
    const exact = searchPlaces(name, "");
    expect(exact.length).toBeGreaterThan(0);
    expect(exact.some((p) => p.key === key)).toBe(false);
    expect(searchPlaces(clue, "").some((p) => p.key === key)).toBe(true);
  }
});
