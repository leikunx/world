import { expect, test } from "bun:test";
import { Scene } from "three";
import { inside, distanceToSegment } from "../../frontend-web-ux/src/pages/home/geography.ts";
import { campusPlaces } from "../../frontend-web-ux/src/pages/home/campus-index.ts";
import { survey } from "../residence-survey.mjs";
import { Game } from "../../frontend-web-ux/src/pages/home/game.ts";
import { Campus } from "../../frontend-web-ux/src/pages/home/campus.ts";
import { perimeterLines } from "../../frontend-web-ux/src/pages/home/perimeter-lines.ts";
import {
  arcadeRails,
  residenceLines,
} from "../../frontend-web-ux/src/pages/home/residence-lines.ts";
import { perimeter, wallRuns } from "../../frontend-web-ux/src/pages/home/perimeter.ts";
import { runtimeUpdate } from "../../../data/survey/gates/perimeter.json";
import inventory from "../../../data/survey/xmu-map/places.json";

test("the offline GIS contains every housing key and exactly the radar's open wall paths", () => {
  const { features } = survey();
  const keys = new Set(features.map((f) => f.id));
  expect(keys.size).toBe(features.length);
  const homes = features.filter((f) => f.geometry.type === "Point");
  const records = inventory.filter((p) => p.kind === "居住" && p.key.startsWith("b"));
  expect(
    homes
      .filter((f) => f.id.startsWith("b"))
      .map((f) => f.id)
      .sort(),
  ).toEqual(records.map((p) => p.key).sort());
  expect(homes.filter((f) => f.id.startsWith("S"))).toHaveLength(32);
  expect(homes.filter((f) => f.id.startsWith("N"))).toHaveLength(6);
  const dorms = homes.filter((f) => f.id.startsWith("D"));
  expect(dorms.map((f) => f.id)).toEqual(["D01", "D02", "D03"]);
  expect(homes).toHaveLength(237);
  expect(new Set(dorms.map((f) => f.properties.source)).size).toBe(3);
  const game = new Game();
  perimeter(new Campus(new Scene(), game, false));
  const lines = features.filter((f) => f.geometry.type === "LineString");
  expect(lines).toHaveLength(360);
  expect(lines).toHaveLength(game.walls.length);
  expect(lines.filter((f) => f.properties.kind === "perimeter")).toHaveLength(277);
  for (const [index, wall] of game.walls.entries()) {
    const { geometry, properties } = lines[index];
    expect(properties.source.length).toBeGreaterThan(0);
    expect(["既有连廊花栏", "局部推断", "片区街景参照", "校图鸟瞰参照", "园区外缘估绘"]).toContain(
      properties.basis,
    );
    expect(geometry.coordinates).toHaveLength(wall.length);
    for (const [i, [lng, lat]] of geometry.coordinates.entries()) {
      const [x, z] = wall[i];
      expect(Math.hypot((lng - 118.1) * 101390 - x, (24.437 - lat) * 110760 - z)).toBeLessThan(
        0.01,
      );
    }
  }
});

test("every probe belongs to its own footprint and a playable destination", () => {
  const { features } = survey();
  const points = features.filter((f) => f.geometry.type === "Point");
  const polygons = features.filter((f) => f.geometry.type === "Polygon");
  const roofs = polygons.filter((f) => f.properties.kind === "housing");
  const links = polygons.filter((f) => f.properties.kind === "gallery");
  expect(roofs).toHaveLength(233);
  expect(links).toHaveLength(13);
  const rooms = new Map(campusPlaces.filter((p) => p.kind === "居住").map((p) => [p.key, p]));
  expect(rooms.size).toBe(218);
  expect(new Set(points.map((f) => f.properties.site))).toEqual(new Set(rooms.keys()));
  expect(roofs.flatMap((f) => f.properties.members.split(",")).sort()).toEqual(
    points.map((f) => f.id).sort(),
  );
  const outlines = new Map();
  for (const f of polygons) {
    const ring = f.geometry.coordinates[0].map(([lng, lat]) => [
      (lng - 118.1) * 101390,
      (24.437 - lat) * 110760,
    ]);
    expect(ring[0]).toEqual(ring.at(-1));
    const area =
      ring.slice(1).reduce((sum, [x, z], i) => sum + ring[i][1] * x - ring[i][0] * z, 0) / 2;
    expect(area, f.id).toBeGreaterThan(1);
    outlines.set(f.id, ring);
  }
  for (const f of points) {
    const { x, z, basis, roof } = f.properties;
    expect(basis.length).toBeGreaterThan(2);
    expect(inside(outlines.get(roof), x, z), f.id).toBe(true);
    const [lng, lat] = f.geometry.coordinates;
    expect(Math.hypot((lng - 118.1) * 101390 - x, (24.437 - lat) * 110760 - z)).toBeLessThan(0.01);
  }
  for (let n = 1; n <= 18; n++) {
    const wings = points.filter((f) => f.properties.site === "haiyun-" + n);
    const prefix = "S" + String(n).padStart(2, "0");
    const single = [11, 12, 15, 18].includes(n);
    expect(wings.map((f) => f.id)).toEqual(single ? [prefix] : [prefix + "A", prefix + "B"]);
    if (!single) expect(wings[0].properties.z).toBeLessThan(wings[1].properties.z);
    expect(links.filter((f) => f.properties.site === "haiyun-" + n)).toHaveLength(
      single || n === 13 ? 0 : 1,
    );
  }
});

test("the survey note identifies the current model and distinguishes observed and estimated sections", async () => {
  const inputs = [
    ["perimeterLinesSHA256", "../frontend-web-ux/src/pages/home/perimeter-lines.ts"],
    ["perimeterPlanSHA256", "../frontend-web-ux/src/pages/home/perimeter-plan.ts"],
    ["residenceLinesSHA256", "../frontend-web-ux/src/pages/home/residence-lines.ts"],
    ["eastPlanSHA256", "../frontend-web-ux/src/pages/home/east-plan.ts"],
    ["residenceRoofsSHA256", "../../data/survey/xmu-map/residence-roofs.json"],
  ];
  for (const [field, file] of inputs) {
    const bytes = await Bun.file(new URL("../" + file, import.meta.url)).arrayBuffer();
    expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex"), file).toBe(
      runtimeUpdate[field],
    );
  }
  expect(perimeterLines).toHaveLength(runtimeUpdate.perimeterChains);
  const exterior = wallRuns();
  expect(exterior).toHaveLength(runtimeUpdate.wallRuns);
  expect(exterior.reduce((s, w) => s + w.length, 0)).toBeCloseTo(runtimeUpdate.wallRunsLengthM, 3);
  const length = (edges) =>
    edges.reduce(
      (d, [, , path]) =>
        d +
        path.slice(1).reduce((s, [x, z], i) => s + Math.hypot(x - path[i][0], z - path[i][1]), 0),
      0,
    );
  expect(residenceLines).toHaveLength(runtimeUpdate.residentialRuns);
  expect(length(residenceLines)).toBeCloseTo(runtimeUpdate.residentialLengthM, 3);
  expect(arcadeRails()).toHaveLength(runtimeUpdate.gardenRuns);
  expect(length(arcadeRails())).toBeCloseTo(runtimeUpdate.gardenLengthM, 3);
  const lines = survey().features.filter((f) => f.geometry.type === "LineString");
  const byBasis = (label) => lines.filter((f) => f.properties.basis === label).map((f) => f.id);
  expect(byBasis("片区街景参照")).toHaveLength(47);
  expect(byBasis("校图鸟瞰参照")).toEqual(["C53", "C54"]);
  expect(byBasis("局部推断")).toEqual([
    "C7",
    "C8",
    "C9",
    "C32",
    "C33",
    "C34",
    "C35",
    "C36",
    "C43",
    "C46",
  ]);
  expect(byBasis("园区外缘估绘")).toHaveLength(exterior.length);
  expect(byBasis("既有连廊花栏")).toHaveLength(arcadeRails().length);
});

test("no mapped fence or retaining wall cuts a residential wing or gallery", () => {
  const { features } = survey();
  const project = ([u, v]) => [(u - 118.1) * 101390, (24.437 - v) * 110760];
  const lots = features
    .filter((f) => f.geometry.type === "Polygon")
    .map((f) => {
      const ring = f.geometry.coordinates[0].map(project);
      const xs = ring.map((p) => p[0]),
        zs = ring.map((p) => p[1]);
      return {
        id: f.id,
        ring,
        west: Math.min(...xs),
        east: Math.max(...xs),
        north: Math.min(...zs),
        south: Math.max(...zs),
      };
    });
  // The sign tells which side of edge AB a point is on. Also test point
  // distances to catch collinear edges, touching endpoints and short returns.
  const side = ([a, b], [u, v], [x, z]) => (u - a) * (z - b) - (v - b) * (x - a);
  const overlaps = (a, b, c, d) =>
    (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) ||
    Math.min(
      distanceToSegment(...a, c, d),
      distanceToSegment(...b, c, d),
      distanceToSegment(...c, a, b),
      distanceToSegment(...d, a, b),
    ) < 0.01;
  const hits = [];
  for (const f of features) {
    if (f.geometry.type !== "LineString") continue;
    const path = f.geometry.coordinates.map(project);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      for (const { id, ring, west, east, north, south } of lots) {
        if (
          Math.max(a[0], b[0]) < west - 0.01 ||
          Math.min(a[0], b[0]) > east + 0.01 ||
          Math.max(a[1], b[1]) < north - 0.01 ||
          Math.min(a[1], b[1]) > south + 0.01
        )
          continue;
        if (inside(ring, ...a) || ring.slice(1).some((d, j) => overlaps(a, b, ring[j], d)))
          hits.push([f.id, i, id]);
      }
    }
  }
  expect(hits).toEqual([]);
});
