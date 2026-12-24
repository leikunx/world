import { expect, test } from "bun:test";
import { findPlace, search } from "../../src/places";

test("009 uses the B1 campus identifier while 011 keeps its existing B links", () => {
  const centre = findPlace("学生活动中心");
  const exchange = findPlace("国际学术交流中心");
  expect(centre?.code).toBe("activity");
  expect(exchange?.code).toBe("B");
  for (const text of ["B1", "b1", " B-1 ", "Ｂ１", "B 1"]) {
    expect(findPlace(text)).toBe(centre);
    expect(search(text)[0]).toBe(centre);
    expect(search(text)).not.toContain(exchange);
  }
  for (const text of ["B", "交流中心", "国际学术交流中心"]) {
    expect(findPlace(text)).toBe(exchange);
    expect(search(text)[0]).toBe(exchange);
  }
});

test("the four neighbouring sports have separate map stops and bilingual results", () => {
  const courts = [
    ["courts", "篮球场", "basketball court", "Outdoor Courts"],
    ["volley", "排球场", "室外排球场", "volleyball court"],
    ["futsal", "五人制足球场", "五人足球", "futsal"],
    ["tennis", "网球场", "室外网球场", "tennis court"],
  ] as const;
  for (const [code, ...names] of courts)
    for (const alias of names) {
      expect(findPlace(alias)?.code).toBe(code);
      expect(search(alias)[0]?.code).toBe(code);
    }
});
