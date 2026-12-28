import { expect, test } from "bun:test";
import { floorGuides } from "../src/atlas/building-section";
import { catalog, locate, search } from "../src/atlas/catalog";
import { libraryFloors } from "../src/site";

test("the library guide shows the documented floors and links to the simulated ground floor", () => {
  expect(libraryFloors).toEqual([
    [1, "一楼", "北阅览室、学术报告厅"],
    [2, "二楼", "海洋图书馆"],
    [5, "五楼", "明德讲堂"],
  ]);
  const guide = floorGuides.library!;
  expect(guide.note).toContain("一楼有北阅览室、学术报告厅，二楼有海洋图书馆，五楼有明德讲堂");
  expect(guide.note).toContain("北阅览室的现状入口");
  expect(guide.opened).toBe(1);
  expect(guide.entries).toEqual([["首层模拟阅览区", "hall-library"]]);
  expect(locate("hall-library")?.place.note).toContain("模拟阅览区");
});

test("documented room names find the building and its floor guide", () => {
  for (const room of ["北阅览室", "海洋图书馆", "明德讲堂"]) {
    expect(locate(room)?.place.id).toBe("library");
    expect(search(catalog, room, "", "").map(({ place }) => place.id)).toEqual(["library"]);
  }
});

test("the open day south reading room is searchable without claiming another playable interior", () => {
  const guide = floorGuides.library!;
  expect(guide.note).toContain("2026 年教学开放日，一楼南阅览室曾举办 VR 体验活动");
  expect(guide.note).toContain("南阅览室的常设布置和馆内动线待核");
  expect(guide.entries).toEqual([["首层模拟阅览区", "hall-library"]]);
  for (const query of ["南阅览室", "一楼南阅览室"]) {
    expect(locate(query)?.place.id).toBe("library");
    expect(search(catalog, query, "", "").map(({ place }) => place.id)).toEqual(["library"]);
  }
});
