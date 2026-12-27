import { expect, test } from "bun:test";
import { byKey, siteById, sites } from "../../backend-service/social-sites";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import {
  numberedBuildingLocation,
  numberedBuildingReference,
  passportCollection,
  passportSiteName,
} from "../src/pages/home/numbered-building-presentation";
import { StampBook } from "../src/pages/home/stamp-book";

const referenceKey = "osm-1213243560";
const gymKey = "b380564";
const poolKey = "b380561";
const oldName = "演武建筑 · 43560";

test("43560 has a relational exterior label while keeping its key, aliases and walk point", () => {
  const site = byKey.get(referenceKey)!;
  const gym = byKey.get(gymKey)!;
  const pool = byKey.get(poolKey)!;
  const reference = numberedBuildingReference(site)!;

  expect(siteById(referenceKey)).toBe(site);
  expect(site.name).toBe(oldName);
  expect(site.x - gym.x).toBeLessThan(-40);
  expect(Math.abs(site.z - gym.z)).toBeLessThan(5);
  expect(site.x).toBeGreaterThan(pool.x);
  expect(site.z).toBeLessThan(pool.z);
  expect(passportSiteName(site)).toBe("明培体育馆西侧楼外");
  expect(numberedBuildingLocation(site)).toBe(reference.displayName);
  expect(reference.hint).toContain("楼名待核");
  expect(reference.aliases).toContain("王清明游泳馆东北侧楼外");
  for (const query of ["43560", "４３５６０", "1213243560", oldName]) {
    const place = searchPlaces(query, "").find(({ key }) => key === referenceKey)!;
    expect(place.name).toBe(oldName);
    expect(walkTarget(place)).toMatchObject({ key: referenceKey, x: -1209.5, z: -203.2 });
  }
});

test("reference records sit outside main progress and real named records retain their titles", () => {
  const anonymous = byKey.get("osm-560035870")!;
  const futureNamedOsm = { key: "osm-1213243560", name: "已核对的实际楼名" };
  expect(numberedBuildingLocation(anonymous)).toBe("凌云片区楼外");
  expect(passportSiteName(anonymous)).toBe(anonymous.name);
  expect(numberedBuildingReference(futureNamedOsm)).toBeUndefined();
  expect(numberedBuildingLocation(futureNamedOsm)).toBeUndefined();
  expect(passportSiteName(futureNamedOsm)).toBe(futureNamedOsm.name);
  expect(passportCollection([futureNamedOsm], new Set()).main).toEqual([futureNamedOsm]);

  const marks = new Set([referenceKey, gymKey, poolKey, "missing-key"]);
  const { main, references, mainCollected, referenceCollected } = passportCollection(sites, marks);
  expect(main).toHaveLength(540);
  expect(references).toHaveLength(74);
  expect(mainCollected).toBe(2);
  expect(referenceCollected).toBe(1);
  expect(main.map(({ key }) => key)).toContain("yanwu-basket");
  expect(references).toContain(byKey.get(referenceKey)!);
  expect(new Set([...main, ...references])).toEqual(new Set(sites));
});

test("a legacy passport retains its first visits and equipped finish across a read and write", () => {
  const saved = {
    marks: [
      { site: referenceKey, at: 1766400000000, together: true, online: false, name: "旧存档旅客" },
      { site: "osm-560035870", at: 1766400000010, together: false },
      { site: gymKey, at: 1766400000020, together: false },
    ],
    title: "同窗旅人",
    color: 3,
  };
  const key = "siming.passport.v1";
  const values = new Map([[key, JSON.stringify(saved)]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, data: string) => values.set(key, data),
    },
  });
  try {
    const book = new StampBook();
    expect(book.marks.size).toBe(3);
    expect(book.collection).toMatchObject({
      mainCollected: 1,
      referenceCollected: 2,
    });
    book.save();
    expect(JSON.parse(values.get(key)!)).toEqual(saved);

    book.merge([{ site: referenceKey, at: 1766400000100, together: false }]);
    const reopened = new StampBook();
    expect(reopened.marks.get(referenceKey)).toEqual({ ...saved.marks[0]!, online: true });
    expect(reopened.marks.size).toBe(3);
    expect(reopened.title).toBe(saved.title);
    expect(reopened.color).toBe(3);

    const completion = () => reopened.badges.find(({ title }) => title === "全景收藏家")!.open;
    expect(completion()).toBe(false);
    for (const { key: site } of reopened.collection.main)
      if (!reopened.marks.has(site)) reopened.add({ site, at: 1766400000200, together: false });
    expect(completion()).toBe(true);
    expect(reopened.collection.referenceCollected).toBe(2);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
