import { expect, test } from "bun:test";
import { directory, lookup, destination, address } from "../../src/indoor/directory";
import { sketch } from "../../src/indoor/plan";
import { findPlace } from "../../src/places";

test("resolves a shared office name to the right building and floor without inventing a room", () => {
  expect(lookup("招生办公室").map(address)).toEqual(["A3-G01", "B1-G10"]);
  expect(lookup("ｂ１－ｇ１１").map((s) => s.name)).toEqual(["校内医务室"]);
  expect(lookup("B1 108d").map((s) => s.name)).toEqual(["预科教师办公室"]);
  expect(lookup("A3-706").map((s) => s.name)).toEqual(["科研及研究生中心", "创新创业中心"]);
  expect(lookup("B1-103")[0]?.note).toContain("B1#B103");
  expect(lookup("咖啡店")).toEqual(lookup("ZUS"));
  expect(lookup("B1#B103")).toEqual(lookup("课外活动办公室"));
  expect(lookup("ZUS")[0]?.code).toBe("");
  expect(lookup("A3-G11")).toHaveLength(0);
  for (const s of directory) {
    const place = findPlace(destination(s.building));
    expect(place?.code).toBe(s.building === "B1" ? "activity" : s.building);
    expect(lookup(s.name)).toContain(s);
  }
});
test("only library keys occupy approximate floor plan zones; letter reuse is floor specific", () => {
  const keys = directory.filter((s) => s.mark);
  expect(keys).toHaveLength(13);
  for (const s of directory) {
    const svg = sketch(s);
    if (!s.mark) {
      expect(svg).toBe("");
      continue;
    }
    expect(svg).toContain("图书馆" + s.floor + "层");
    const count = svg.match(/class="chosen"/g)?.length;
    expect(count).toBe(s.mark === "O" ? 4 : s.mark === "E" ? 2 : 1);
  }
  expect(keys.filter((s) => s.mark === "B").map((s) => s.name)).toEqual([
    "图书馆信息技术服务台",
    "东阅览长廊",
  ]);
});
