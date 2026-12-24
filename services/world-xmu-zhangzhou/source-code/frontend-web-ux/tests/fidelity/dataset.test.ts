import { expect, test } from "bun:test";
import { dataset } from "./dataset";
import { score } from "./score";

test("the outdoor inventory, sources, images, camera settings and two-way routes stay linked", () => {
  const { expected, places, roster, cases, routes } = dataset();
  expect(roster).toBe("8e267d7a7c37fc55a212cc8b6f32eec4badea70a944f8746fd131abf5266f025");
  expect(places.size).toBe(138);
  expect(routes.length).toBe(10);
  expect(routes.filter((r) => r.关键).map((r) => r.编号)).toEqual(["R01", "R02", "R03"]);
  expect(cases.size).toBe(276);
  const report = score(expected, []);
  expect(report.全校.应验).toBe(1380);
  expect(report.全校.有现实依据).toBe(1168);
  expect(report.全校.保守分).toBe(0);
  expect(report.全校.模型.应验).toBe(690);
  expect(report.关键未通过).toHaveLength(32);
}, 30000);
