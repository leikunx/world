import { expect, test } from "bun:test";
import { join } from "node:path";
import { catalog, locate, locateArrival, search } from "../src/atlas/catalog";
import { clockPlaqueHref } from "../src/atlas/clock-plaque";
import { shuren } from "../src/cultural-stops";
import { hallEntrances } from "../src/hall-directory";
import { allowed } from "../src/navigation";
import { findPlace } from "../src/site";

test("both spellings of the four plaques lead to the clock tower portico", () => {
  const passage = locate("030")!;
  for (const term of ["明德树人", "明德樹人"]) {
    expect(locate(term)).toBe(passage);
    const results = search(catalog, term, "", "");
    expect(results[0]).toBe(passage);
    expect(results.map((landmark) => landmark.no)).not.toContain(70);
  }
  expect(passage.place.note).toContain("从右向左读「明德樹人」四块金字方牌");
  const query = new URL(clockPlaqueHref, "http://localhost").searchParams;
  const { place: destination } = locateArrival(query.get("place")!, query.get("angle"))!;
  expect(query.get("view")).toBe("first");
  expect(destination.id).toBe("passage");
  expect([destination.x, destination.z, destination.heading, destination.pitch]).toEqual([
    87, -34, -90, 23,
  ]);
  expect(allowed(destination.x, destination.z)).toBeTrue();
});

test("direct plaque aliases use the plaque camera while explicit angles retain their stops", () => {
  for (const term of ["明德树人", "明德樹人"]) {
    const query = new URLSearchParams({ place: term, view: "first" });
    const alias = query.get("place")!;
    const { place: plaque } = locateArrival(alias, query.get("angle"))!;
    expect([plaque.x, plaque.z, plaque.heading, plaque.pitch]).toEqual([87, -34, -90, 23]);
    query.set("angle", "1");
    expect(locateArrival(alias, query.get("angle"))?.place).toBe(locate("030")?.place);
    query.set("angle", "2");
    const { place: alternate } = locateArrival(alias, query.get("angle"))!;
    expect([alternate.x, alternate.z, alternate.heading, alternate.pitch]).toEqual([
      87, -34, -90, 2,
    ]);
  }
  expect(locateArrival("030", null)?.place).toBe(locate("030")?.place);
});

test("the Four Precepts Hall keeps the playable gallery with its evidence marked", () => {
  expect(findPlace("clock")?.note).toContain("拱外是「樂誠堂」三牌");
  expect(findPlace("sizhen")?.note).toContain("从左到右是「四」「箴」「堂」三块绿字牌");
  expect(shuren.id).toBe("shuren");
  expect(shuren.name).toContain("模拟门廊");
  expect([shuren.x, shuren.z]).toEqual([110, -6.95]);
  const entrance = hallEntrances.find((place) => place.id === "hall-sizhen")!;
  expect([entrance.x, entrance.z]).toEqual([110, -5.7]);
  expect(entrance.note).toContain("红褐拼板和青绿竖字");
  const gallery = locate("034")!;
  expect(locate("四箴堂木刻展廊")).toBe(gallery);
  expect(gallery.place.name).toContain("模拟陈列");
  expect(gallery.place.note).toContain("四箴堂一层侧墙有木刻");
  expect(gallery.place.note).toContain("红褐拼板和青绿竖字");
  expect(gallery.place.note).toContain("展墙位置待核");
  expect(locate("070")?.place.note).toContain("模拟木刻展廊");
});

test.each(["plan", "2012", "memory"])(
  "the %s comparison describes the plaques and exhibit the player sees",
  (edition) => {
    // Load edition-dependent modules once in a fresh process, as in a page load.
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        "-e",
        `globalThis.location = new URL("http://localhost/?edition=" + process.env.MINGDE_EDITION);
         const { findPlace } = await import("./src/site");
         const { hallEntrances } = await import("./src/hall-directory");
         console.log(JSON.stringify([
           findPlace("clock").note,
           findPlace("sizhen").note,
           hallEntrances.find((place) => place.id === "hall-sizhen").note,
         ]));`,
      ],
      { cwd: join(import.meta.dir, ".."), env: { ...process.env, MINGDE_EDITION: edition } },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    const [clock, sizhen, entrance] = JSON.parse(result.stdout.toString()) as string[];
    expect(clock).toContain("「乐诚堂」");
    expect(clock).not.toContain("四盏方灯");
    expect(sizhen).toContain("四块金字方牌");
    expect(entrance).toContain("四块金字方牌");
    expect(entrance).toContain("旧展柜");
    expect(entrance).not.toContain("青绿竖字");
  },
);
