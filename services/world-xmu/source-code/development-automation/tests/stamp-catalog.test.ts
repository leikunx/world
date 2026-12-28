import { test, expect } from "bun:test";
import { catalog, catalogModule } from "../stamp-catalog";
import { campusPlaces, directoryPlaces } from "../../frontend-web-ux/src/pages/home/campus-index";
import { map } from "../../frontend-web-ux/src/pages/home/geography";
import { Game, stops } from "../../frontend-web-ux/src/pages/home/game";
import { travelTarget } from "../../frontend-web-ux/src/pages/home/atlas";
import { around, siteById, sites, byKey, legacySites } from "../../backend-service/social-sites";
import { routes, regions, region } from "../../frontend-web-ux/src/pages/home/stamp-book";

test("catalog links every published destination, numbered block, legacy approach and surveyed footprint", () => {
  const generated = catalog();
  expect(generated.rows.length).toBe(sites.length);
  expect(byKey.size).toBe(sites.length);
  expect(Buffer.byteLength(catalogModule())).toBeLessThan(100000);
  expect(new Set(legacySites).size).toBe(stops.length);
  for (const [id] of map.buildings) expect(byKey.has(generated.shapes["osm-" + id]!)).toBe(true);
  for (const key of Object.values(generated.shapes)) expect(byKey.has(key)).toBe(true);
  const exteriorReference = "seaside-W01";
  for (const s of sites) {
    expect(
      around({ x: s.walkX, z: s.walkZ, y: 0 }).some((m) => m.site === s),
      s.key,
    ).toBe(s.key !== exteriorReference);
    expect(around({ x: s.x, z: s.z, y: s.ceiling + 1 }).some((m) => m.site === s)).toBe(false);
  }
  const directory = new Map(directoryPlaces.map((place) => [place.key, place]));
  const referenceHosts = new Map([
    ["p1585150", "haiyun-1"],
    ["p1585153", "haiyun-6"],
    ["p396366", "b390018"],
  ]);
  for (const p of campusPlaces) {
    const s = siteById(p.key);
    expect(s, p.key).toBeDefined();
    const [x, z] = directory.get(p.key)?.walk ?? p.walk;
    const nearby = around({ x: x!, z: z!, y: 0 });
    const hostKey = referenceHosts.get(p.key);
    if (hostKey) {
      expect(s?.key, p.key).toBe(hostKey);
      expect(
        nearby.some((m) => m.site === s),
        p.key,
      ).toBe(false);
      const [walkX, walkZ] = directory.get(hostKey)!.walk;
      expect(
        around({ x: walkX!, z: walkZ!, y: 0 }).some((m) => m.site === s),
        hostKey,
      ).toBe(true);
    } else {
      expect(
        nearby.some((m) => m.site === s),
        p.key,
      ).toBe(p.key !== exteriorReference);
    }
  }
  expect(byKey.has(exteriorReference)).toBe(true);
  expect(generated.porches[exteriorReference]).toEqual([]);
  for (const [i, s] of stops.entries()) {
    const target = byKey.get(legacySites[i]!);
    for (const driving of [false, true]) {
      const g = new Game();
      g.driving = driving;
      expect(around({ ...travelTarget(g, s, i), y: 0 }).some((m) => m.site === target)).toBe(true);
    }
  }
  for (const group of routes) expect(group.sites.every((s) => !!s)).toBe(true);
  expect(new Set(sites.map(region)).size).toBe(regions.length);
});

test("the standalone site lookup uses the emitted door frames without loading the scene", async () => {
  const parser = new Bun.Transpiler({ loader: "ts" });
  const runtime = await Bun.file(
    new URL("../../backend-service/social-sites.ts", import.meta.url),
  ).text();
  for (const { path } of parser.scanImports(runtime)) expect(path).not.toContain("../");
  const source = catalogModule();
  expect(parser.scanImports(source)).toHaveLength(0);
  const url = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const { table } = (await import(url)) as {
    table: Omit<ReturnType<typeof catalog>, "shapes">;
  };
  const { shapes, ...expected } = catalog();
  expect(table).toEqual(expected);
  const { porches, rows } = table;
  expect(porches["haiyun-housing"]).toEqual(porches["north-2"]);
  for (let i = 0; i < 13; i++) {
    const key = "north-" + i;
    const site = byKey.get(key)!;
    const row = rows.find(([id]) => id === key)!;
    expect(porches[key]).toBeDefined();
    expect([row[1], row[5], row[6]]).toEqual([site.name, site.walkX, site.walkZ]);
  }
});
