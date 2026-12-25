import { test, expect } from "bun:test";
import { catalog, catalogModule } from "../stamp-catalog";
import { campusPlaces } from "../../frontend-web-ux/src/pages/home/campus-index";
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
  for (const s of sites) {
    expect(around({ x: s.walkX, z: s.walkZ, y: 0 }).some((m) => m.site === s)).toBe(true);
    expect(around({ x: s.x, z: s.z, y: s.ceiling + 1 }).some((m) => m.site === s)).toBe(false);
  }
  for (const p of campusPlaces) {
    const s = siteById(p.key);
    expect(s).toBeDefined();
    expect(around({ x: p.walk[0]!, z: p.walk[1]!, y: 0 }).some((m) => m.site === s)).toBe(true);
  }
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
