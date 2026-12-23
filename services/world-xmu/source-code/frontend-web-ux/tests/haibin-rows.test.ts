import { expect, test } from "bun:test";
import { Scene } from "three";
import east from "../../../data/survey/east-neighbors/footprints.json" with { type: "json" };
import coast from "../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import { campusPlaces, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { haibinRowLots } from "../src/pages/home/haibin-rows";
import { fixtures } from "./siming-coverage";
import { Game } from "../src/pages/home/game";
import { Campus } from "../src/pages/home/campus";
import { perimeter } from "../src/pages/home/perimeter";
import { haibinHomes } from "../src/pages/home/haibin-lots";
import { blockOutline } from "../src/pages/home/east-plan";
import { inside } from "../src/pages/home/geography";

// Compare each of the five fixed probes with the intended roof. A different
// building on the other side of a lane must not satisfy this check.
const expected = [
  ["b510838", "P01"],
  ["b510839", "P02"],
  ["b510843", "P03"],
  ["b510852", "W07"],
  ["b510851", "W06"],
  ["b510849", "W05"],
  ["b510848", "W04"],
  ["b510847", "P04"],
  ["b510828-a", "N10"],
  ["b510829", "N09"],
  ["b510830", "N05"],
  ["b510831", "N04"],
  ["b510832", "N01"],
  ["b504595", "N11"],
  ["b504606", "N06"],
  ["b504663", "N02"],
  ["b504665", "N12"],
  ["b510622", "N07"],
  ["b510632", "N13"],
  ["b510630", "N08"],
  ["b510628", "N03"],
  ["b510636", "A05"],
  ["b510638", "A01"],
  ["b510640", "A06"],
  ["b510642", "A02"],
  ["b510652", "A09"],
  ["b510649", "A08"],
  ["b510645", "A07"],
  ["b510647", "A03"],
  ["b510655", "E07"],
  ["b510657", "E06"],
  ["b510659", "E04"],
  ["b510661", "E02"],
  ["b510663", "E08"],
  ["b510665", "E05"],
  ["b510668", "E03"],
  ["b510670", "E01"],
  ["b510682", "YW05"],
  ["b510679", "YW06"],
  ["b510677", "YW04"],
  ["b510674", "YW03"],
  ["b510672", "YW02"],
  ["D01", "D01"],
  ["D02", "D02"],
  ["D03", "D03"],
  ["b510828-b", "N10"],
  ["b510625", "N02"],
  ["b510634", "A04"],
] as const;
test("海滨新区、海滨 51–55 与东区按楼排核对屋面和到达点", () => {
  const game = new Game();
  perimeter(new Campus(new Scene(), game, false));
  const sites = fixtures();
  const [, ...a04] = haibinHomes.find(([n]) => n === 206)!;
  const shared = new Set<string>();
  for (const [key, id] of expected) {
    const p = campusPlaces.find((p) => p.key === key)!;
    const building = id.startsWith("Y")
      ? coast.buildings.find((b) => b.id === id.slice(1))
      : east.buildings.find((b) => b.id === id);
    const [x, z, angle, w, d] =
      id === "A04"
        ? a04
        : ([building!.x, building!.z, building!.yaw, building!.width, building!.depth] as const);
    expect([p.x, p.z], key).toEqual([x, z]);
    if (id !== "A04") {
      shared.add(id);
      expect(haibinRowLots, key).toContainEqual([x, z, angle, w, d]);
    }
    const outline = blockOutline([x, z, angle, w, d]);
    const points = sites.find((a) => a.key === key)!.points;
    expect(points).toHaveLength(5);
    for (const [u, v] of points) expect(inside(outline, u, v), p.name).toBe(true);
    const start = walkStart(p);
    expect(inside(outline, start.x, start.z)).toBe(false);
    // The line of sight to the door must not cross a retaining wall.
    const [tx, tz] = p.look ?? [x, z];
    for (let j = 0; j < 100; j++) {
      const u = start.x + ((tx! - start.x) * j) / 100;
      const v = start.z + ((tz! - start.z) * j) / 100;
      expect(game.solid(u, v, 0.34), p.name).toBe(false);
    }
  }
  expect(shared.size).toBe(haibinRowLots.length);
});
test("海滨新区三栋宿舍单列，原有校图检索不会跳到西侧的另一排楼", () => {
  for (const [i, name] of ["海滨新区一", "海滨新区二", "海滨新区三"].entries()) {
    const b = east.buildings.find((b) => b.name === name)!;
    const place = searchPlaces("海滨新区" + (i + 1) + "号楼", "居住")[0]!;
    expect(place.key).toBe(b.id);
    expect(place.name).toBe(b.name!);
    expect(place.origin?.url).toBe("https://www.openstreetmap.org/node/" + b.osmNode);
    const arrival = walkStart(place);
    expect(Math.hypot(arrival.x - b.x, arrival.z - b.z)).toBeCloseTo(b.depth / 2 + 3.8, 4);
  }
  for (const n of [52, 54, 55]) expect(searchPlaces("海滨" + n, "居住")[0]!.x).toBeGreaterThan(230);
});
