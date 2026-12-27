import { expect, test } from "bun:test";
import coverage from "../../../data/survey/xmu-map/coverage.json" with { type: "json" };
import { matchingWise, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { verifyCoverage } from "./siming-coverage";

test("academic coverage follows the Chow courtyard and preserves the WISE building reference", () => {
  const chow = searchPlaces("邹至庄经济研究院", "");
  const wise = searchPlaces("王亚南经济研究院", "");
  expect(chow.map(({ key }) => key)).toEqual(["chow-institute"]);
  expect(wise.map(({ key }) => key)).toEqual(["b382397"]);
  expect(coverage.records["a-chow"]).toEqual(["college", chow[0]!.key]);
  expect(coverage.records["a-wise"]).toEqual(["college", wise[0]!.key]);
  expect(chow[0]!.view).toBe("?college=chow");
  expect(walkTarget(chow[0]!)).toMatchObject({ x: -1053.08, z: -548.62 });
  expect(matchingWise(wise[0]!.key, "WISE")?.access.label).toBe("A 座楼外参考");

  const stale = structuredClone(coverage);
  stale.records["a-chow"] = ["college", "b382397"];
  expect(() => verifyCoverage(undefined, stale)).toThrow("a-chow missing searchable name");
  const crossed = structuredClone(coverage);
  crossed.records["a-wise"] = ["college", "chow-institute"];
  expect(() => verifyCoverage(undefined, crossed)).toThrow("a-wise missing college");
});
