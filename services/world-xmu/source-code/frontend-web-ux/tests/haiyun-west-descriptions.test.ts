import { StampBook } from "../src/pages/home/stamp-book";
import { haiyunWestStampPorches } from "../src/pages/home/haiyun-west-stamps";
import { expect, test } from "bun:test";
import { siteById } from "../../backend-service/social-sites";
import { directoryPlaces, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { haiyunPhasePorches, haiyunPhaseStops } from "../src/pages/home/haiyun-phase-stops";
import {
  haiyunWestArchiveReference,
  haiyunWestDescription,
} from "../src/pages/home/haiyun-west-descriptions";
import { haiyunWestStops } from "../src/pages/home/haiyun-west-stops";

const ids = [
  ["N", 1, 6, 481],
  ["W", 7, 18, 487],
] as const;

test("phase-two and west exteriors keep distinct titles, directions and historical identifiers", () => {
  const titles = new Set<string>();
  const directions = new Set<string>();
  for (const [prefix, first, last, archiveOffset] of ids) {
    for (let number = first; number <= last; number++) {
      const id = prefix + String(number).padStart(2, "0");
      const key = `seaside-${id}`;
      const code = `P${number + archiveOffset}`;
      const description = haiyunWestDescription(key)!;
      expect(siteById(key)?.key).toBe(key);
      expect(description).toMatchObject({ key, id, code });
      expect(description.aliases.slice(0, 4)).toEqual([
        id,
        code,
        `海韵街区 · ${id}`,
        `海韵街区${id}`,
      ]);
      expect(description.displayName).not.toMatch(/[NWP]\d+/);
      expect(description.access.hint).toContain(`参照编号 ${id} / ${code}。`);
      expect(description.access.hint).toEndWith(
        prefix === "W" ? "实地楼名与通行待核。" : "实地通行待核。",
      );
      expect(description.access.label === "楼外观景").toBe(id === "N01" || id === "N03");
      titles.add(description.displayName);
      directions.add(description.access.hint.split(" 参照编号 ")[0]!);
    }
  }
  expect(titles.size).toBe(18);
  expect(directions.size).toBe(18);
  expect(haiyunWestDescription("seaside-N01")?.displayName).toStartWith("综合文体中心");
  expect(haiyunWestDescription("seaside-N06")?.displayName).toStartWith("综合文体中心");
  const eastFilm = haiyunWestDescription("seaside-N03")!;
  expect(eastFilm.access.label).toBe("楼外观景");
  expect(eastFilm.aliases.slice(4)).toEqual(["海韵北侧围栏内 · 网格窗楼外", "海韵网格窗楼外"]);
  expect(haiyunWestDescription("seaside-W08")?.access.hint).toContain("从围栏南边");
  expect(haiyunWestDescription("seaside-W09")?.access.hint).toContain("朝西的石阶");
  expect(haiyunWestDescription("seaside-W10")?.access.hint).toContain("南墙下");
  expect(haiyunWestDescription("seaside-N11")).toBeUndefined();
  expect(haiyunWestDescription("seaside-W01")).toBeUndefined();
  expect(haiyunWestDescription("seaside-W19")).toBeUndefined();
});

test("the two phase-two viewpoints and the west facades match their measured frames", () => {
  const stamps = new Set<string>([
    ...haiyunPhasePorches.map(({ key }) => key),
    ...haiyunWestStops.map(({ key }) => key),
  ]);
  const stops = [...haiyunPhaseStops, ...haiyunWestStops];
  expect(stops).toHaveLength(18);
  expect(stamps.size).toBe(16);
  for (const { key } of stops) {
    expect(haiyunWestDescription(key)?.access.label === "楼外观景", key).toBe(!stamps.has(key));
    expect(haiyunWestStampPorches(key)?.length, key).toBeGreaterThan(0);
  }
});

test("the directory resolves distinct facade titles and exact legacy queries in place", () => {
  for (const [prefix, first, last] of ids) {
    for (let number = first; number <= last; number++) {
      const id = prefix + String(number).padStart(2, "0");
      const key = `seaside-${id}`;
      const description = haiyunWestDescription(key)!;
      const rows = directoryPlaces.filter((entry) => entry.key === key);
      expect(rows, key).toHaveLength(1);
      expect(rows[0]?.access).toEqual(description.access);
      expect(rows[0]?.noStamp).not.toBe(true);
      for (const query of [description.displayName, ...description.aliases]) {
        const results = searchPlaces(query, "楼宇");
        expect(results[0]?.key, query).toBe(key);
      }
    }
  }
  for (const stop of [...haiyunPhaseStops, ...haiyunWestStops]) {
    const place = directoryPlaces.find(({ key }) => key === stop.key)!;
    const look = "look" in stop ? stop.look : stop.door;
    expect(place.walk, stop.key).toEqual([stop.walk.x, stop.walk.z]);
    expect(place.look, stop.key).toEqual([look.x, look.z]);
    const target = walkTarget(place, true);
    expect({ x: target.x, z: target.z }).toEqual(stop.walk);
    expect(target.lookAt).toEqual(look);
    expect(target.entrance).toBeUndefined();
  }
  expect(searchPlaces("海韵街区 · N11", "")[0]?.key).toBe("seaside-N11");
  expect(searchPlaces("P489", "")[0]?.key).toBe("seaside-N11");
  expect(searchPlaces("海韵街区 · N10", "")[0]?.key).toBe("seaside-N10");
  expect(searchPlaces("电影学院", "")[0]?.key).toBe("b390018");
});

test("W01 and P493 refer to existing 184 without adding a place", () => {
  const { key, aliases, hint } = haiyunWestArchiveReference;
  expect(key).toBe("b510670");
  expect(siteById("seaside-W01")?.key).toBe("seaside-W01");
  expect(hint).toContain("海滨东区25东端的旧模型参照");
  expect(directoryPlaces.filter((entry) => entry.key === key)).toHaveLength(1);
  expect(directoryPlaces.some((entry) => entry.key === "seaside-W01")).toBe(false);
  for (const query of [...aliases, "海滨东区25"]) {
    expect(searchPlaces(query, "")[0]?.key, query).toBe(key);
  }
  expect(searchPlaces("海滨东区30", "")[0]?.key).toBe("b510672");
  expect(searchPlaces("海滨东区27", "")[0]?.key).toBe("b510679");
});

test("retired W01 stays readable without blocking current collection or manufacturing a stamp", () => {
  const book = new StampBook();
  const { legacyKey, key } = haiyunWestArchiveReference;
  const earned = () => book.badges.find((b) => b.title === "全景收藏家")!.open;
  for (const site of book.collection.main) {
    if (site.key !== legacyKey && site.key !== key)
      book.add({ site: site.key, at: 1, together: false });
  }
  expect(earned()).toBe(false);
  book.add({ site: key, at: 2, together: false });
  expect(earned()).toBe(true);
  expect(book.marks.has(legacyKey)).toBe(false);
  book.add({ site: legacyKey, at: 3, together: true });
  expect(book.marks.get(legacyKey)).toMatchObject({ at: 3, together: true });
  expect(earned()).toBe(true);
});
