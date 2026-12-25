import { expect, test } from "bun:test";
import { Ray, Scene, Vector3 } from "three";
import { coastalRow } from "../src/pages/home/coastal-rows";
import { coastalRows } from "../src/pages/home/coastal-row-plan";
import { terraceGarden } from "../src/pages/home/east-terrace-garden";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";
import east from "../../../data/survey/east-neighbors/footprints.json" with { type: "json" };
import coast from "../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import { campusPlaces, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { eastNeighbors } from "../src/pages/home/east-neighbors";
import { haibinRowLots } from "../src/pages/home/haibin-rows";
import { fixtures } from "./siming-coverage";
import { Game } from "../src/pages/home/game";
import { Campus, disk } from "../src/pages/home/campus";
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
      id === "E01"
        ? // Three stair enclosures, 19.4 m apart, on one uninterrupted roof.
          ([655.1, 187.05, -0.014, 58.2, 11] as const)
        : id === "A04"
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
test("东区 25 号跨过旧分界，三处门阶都朝向林缘与住宅之间的巷道", () => {
  const game = new Game();
  const c = new Campus(new Scene(), game, false);
  eastNeighbors(c);
  perimeter(c);
  const place = campusPlaces.find((p) => p.key === "b510670")!;
  const start = walkStart(place);
  expect(start.z).toBeLessThan(178);
  expect(game.solid(start.x, start.z, 0.72)).toBe(false);
  const row = game.obstacles.filter(
    (o) => o.x > 625 && o.x < 697 && o.z > 180 && o.z < 194 && o.height > 15,
  );
  expect(row).toHaveLength(1);
  expect(row[0]!.newFootprint).toBe(true);
  const outline = row[0]!.outline!;
  const old = [
    east.buildings.find((b) => b.id === "E01")!,
    coast.buildings.find((b) => b.id === "W01")!,
  ];
  for (const { x, z } of old) expect(inside(outline, x, z)).toBe(true);
  for (let x = 627; x < 684; x += 0.5) {
    expect(inside(outline, x, 187)).toBe(true);
    expect(game.solid(x, 177, 0.72)).toBe(false);
  }
  for (const x of [635.8, 655.2, 674.6]) {
    const z = 181.55 + (x - 655.1) * 0.014;
    expect(game.walks?.sample(x, z - 0.61)).toBeDefined();
    expect(game.walks?.sample(x, z - 1.6)).toBeDefined();
    for (let at = 176.5; at < z - 0.4; at += 0.1) expect(game.solid(x, at, 0.34)).toBe(false);
  }
  expect(game.solid(673, 196.05, 0.34)).toBe(true);
  expect(game.solid(673, 201, 0.72)).toBe(false);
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

test("东区 25 号楼前的绿篱避开到达镜头与人物之间的视线", () => {
  const place = campusPlaces.find((p) => p.key === "b510670")!;
  const { x, z, yaw } = walkStart(place);
  const y = terrainHeight(x, z);
  // The hedge is painted on crossed planes, outside the solid collision
  // mesh. Check the actual transforms from the walking camera to the pilot.
  const back = 3.06;
  const eye = new Vector3(
    x - Math.sin(yaw) * back,
    y + 1.56 + Math.tan(place.pitch!) * back,
    z + Math.cos(yaw) * back,
  );
  const toward = new Vector3(x, y + 1, z).sub(eye);
  const length = toward.length();
  const ray = new Ray(eye, toward.normalize());
  const hit = new Vector3();
  canopy.computeBoundingBox();
  for (const high of [false, true]) {
    const c = new Campus(new Scene(), new Game(), high);
    terraceGarden(c);
    const leaves = c.bins.get(canopy)!;
    expect(leaves.length).toBeGreaterThan(0);
    const blocked = leaves.some(({ matrix }) => {
      const box = canopy.boundingBox!.clone().applyMatrix4(matrix);
      return (
        box.containsPoint(eye) || (!!ray.intersectBox(box, hit) && eye.distanceTo(hit) <= length)
      );
    });
    expect(blocked).toBe(false);
  }
});

test("东区 23 和 29 号的草坪随街道下坡，石砌边缘不封住两端的转弯", () => {
  for (const high of [true, false]) {
    const c = new Campus(new Scene(), new Game(), high);
    perimeter(c);
    terraceGarden(c);
    for (const [edge, lawn] of [
      [654.61, 653.74],
      [667.16, 670.83],
    ] as const) {
      for (let z = 233.5; z < 248; z += 0.25) {
        expect(c.game.solid(edge, z, 0.34)).toBe(true);
        expect(c.game.walks?.sample(lawn, z)?.y).toBeGreaterThan(terrainHeight(lawn, z) + 0.19);
      }
      for (const z of [229, 251.9]) expect(c.game.solid(edge, z, 0.45)).toBe(false);
      const at = (z: number) => c.game.walks!.sample(lawn, z)!.y;
      expect(at(233.6) - at(248)).toBeGreaterThan(0.65);
      for (let z = 233.5; z < 248; z += 0.1)
        expect(Math.abs(at(z) - at(z + 0.1))).toBeLessThan(0.015);
    }
    for (let z = 202.6; z < 278.4; z += 0.4) {
      expect(c.game.solid(660.7, z, 4)).toBe(false);
      expect(c.game.walks?.sample(660.7, z)).toBeUndefined();
    }
  }
});

test("每排阳台保留玻璃、遮阳篷和开放栏板，包括海韵测区的五排 YW 楼", () => {
  expect(coastalRows.filter((row) => row.id.startsWith("YW"))).toHaveLength(5);
  for (const row of coastalRows) {
    const c = new Campus(new Scene(), new Game());
    coastalRow(c, terrainHeight, row);
    const colors = new Set([...c.bins.values()].flat().map((part) => part.color.getHexString()));
    expect(colors.has("ffffff"), row.id + " missing material").toBe(false);
    expect(colors.has("58798a"), row.id + " awning").toBe(true);
    expect(colors.has("48565c"), row.id + " glazing").toBe(true);
    expect(colors.has("554e4c"), row.id + " balustrade").toBe(true);
  }
});

test("东区坡巷回望时，来路在凸面镜正面，立柱不挡路口", () => {
  // Baidu 059 faces ENE along the drive with the bend in the foreground.
  const eye = new Vector3(485.6, terrainHeight(485.6, 228.7) + 1.88, 228.7);
  for (const high of [false, true]) {
    const c = new Campus(new Scene(), new Game(), high);
    terraceGarden(c);
    const [mirror] = c.bins.get(disk)!.filter((part) => part.color.getHexString() === "8c9c9b");
    const at = new Vector3().setFromMatrixPosition(mirror!.matrix);
    const ray = at.clone().sub(eye).normalize();
    const normal = new Vector3(0, 1, 0).transformDirection(mirror!.matrix);
    expect(ray.x).toBeGreaterThan(0.6);
    expect(ray.z).toBeLessThan(-0.38);
    expect(normal.dot(ray)).toBeLessThan(-0.92);
    expect(c.game.solid(at.x, at.z, 0.34)).toBe(true);
    for (let x = 477; x <= 505; x += 0.25) expect(c.game.solid(x, 228.7, 1.8)).toBe(false);
    // Staggered intersection. The southern cross street runs west of East 16.
    for (let z = 214; z <= 228.7; z += 0.25) expect(c.game.solid(487, z, 1.8)).toBe(false);
    for (let z = 228.7; z <= 240; z += 0.25) expect(c.game.solid(478, z, 1.8)).toBe(false);
  }
});
