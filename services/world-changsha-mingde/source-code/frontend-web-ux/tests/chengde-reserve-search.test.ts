import { expect, test } from "bun:test";
import { floorGuides } from "../src/atlas/building-section";
import { catalog, locate, search } from "../src/atlas/catalog";

test("searching for Chengde's published reserve rooms gives the building's evidence", () => {
  const building = locate("chengde")!;
  expect(building).toBeDefined();
  for (const query of ["C602", " c603 ", "成德楼Ｃ６０２", "C602/C603", "六楼备用考室"]) {
    expect(search(catalog, query, "", "")).toEqual([building]);
  }
  expect(search(catalog, "C602", "湖畔", "教学")).toEqual([building]);
  expect(search(catalog, "C602", "教学区", "")).toEqual([]);
});

test("reserve records do not add room arrivals or a sixth playable floor", () => {
  expect(locate("C602")).toBeUndefined();
  expect(locate("C603")).toBeUndefined();
  expect(search(catalog, "C606", "", "")).toEqual([]);
  expect(search(catalog, "成德楼北翼 C602", "", "")).toEqual([]);

  const guide = floorGuides.chengde!;
  expect(guide.note).toContain("游戏内两翼各开放五层漫游");
  expect(guide.note).toContain("六楼备用考室 C602、C603");
  expect(guide.note).toContain("六楼所属楼翼、房间位置和到达路线待核");
  expect(guide.opened).toBe(5);
});
