import { expect, test } from "bun:test";
import { InstancedMesh, MeshLambertMaterial, Scene } from "three";
import places from "../../../data/survey/xmu-map/places.json" with { type: "json" };
import { apartmentCourts } from "../src/pages/home/apartment-courts";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Campus } from "../src/pages/home/campus";
import { apartmentVisits, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import {
  apartmentNumbers,
  apartmentWings,
  apartmentWing,
  blockOutline,
  galleries,
  shortWings,
  residencePlan,
} from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { inside } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";

test("public building numbers denote courts rather than Blender instance groups", () => {
  expect(apartmentWings).toHaveLength(32);
  expect(shortWings).toHaveLength(15);
  expect(apartmentVisits).toHaveLength(18);
  for (const [i, place] of apartmentVisits.entries()) {
    const n = i + 1;
    expect(place.key).toBe("haiyun-" + n);
    expect(searchPlaces("海韵学生公寓" + n + "号楼", "居住")[0]!.key).toBe(place.key);
    const pair = apartmentWings.filter((_, index) => apartmentNumbers[index] === n);
    const names = pair.map((lot) => apartmentWing(apartmentWings.indexOf(lot)));
    expect(names.sort()).toEqual([11, 12, 15, 18].includes(n) ? [""] : ["北翼", "南翼"]);
    const [x, z, t, , d] = pair[0]!;
    const start = walkStart(place);
    const setback = [7, 16, 18].includes(n) ? 4.75 : 6;
    expect(start.x).toBeCloseTo(x + Math.sin(t) * (d / 2 + setback), 5);
    expect(start.z).toBeCloseTo(z + Math.cos(t) * (d / 2 + setback), 5);
    expect(Math.cos(start.yaw) * Math.cos(t) - Math.sin(start.yaw) * Math.sin(t)).toBeCloseTo(1, 4);
  }
  // Three independent university point labels disambiguate the student side
  // of the road. The pins are illustrative and may sit outside the façade.
  for (const [pin, n] of [
    ["p1585150", 1],
    ["p1585153", 6],
    ["p395595", 16],
  ] as const) {
    const { x, z } = places.find((p) => p.key === pin)!;
    const distances = apartmentWings.map(([u, v]) => Math.hypot(x - u, z - v));
    const closest = Math.min(...distances);
    expect(closest).toBeLessThan(26);
    expect(apartmentNumbers[distances.indexOf(closest)]).toBe(n);
  }
});

test("the 15 gallery ends meet facing wings with a pedestrian passage between their piers", () => {
  const c = new Campus(new Scene(), new Game(), false);
  apartmentCourts(c, terrainHeight);
  expect(galleries.map((g) => g.number)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 16, 16, 17, 17,
  ]);
  for (const {
    number,
    lot: [x, z, yaw, w, d],
    origin,
  } of galleries) {
    const other = apartmentWings.find((b, i) => apartmentNumbers[i] === number && b !== origin)!;
    c.place(x, z, yaw);
    expect(d).toBeGreaterThan(6);
    for (const [s, side] of [
      [-1, origin],
      [1, other],
    ] as const) {
      const ring = blockOutline(side);
      for (const u of [-w / 2, 0, w / 2]) {
        const a = c.project(u, s * (d / 2 + 0.02)),
          b = c.project(u, s * (d / 2 - 0.02));
        expect(inside(ring, a.x, a.z), String(number)).toBe(true);
        expect(inside(ring, b.x, b.z), String(number)).toBe(false);
      }
      const pier = c.project(0, s * (d / 2 - 1.6));
      expect(c.game.solid(pier.x, pier.z, 0.14)).toBe(true);
    }
    for (let u = -w / 2 - 1; u <= w / 2 + 1; u += 0.2) {
      const at = c.project(u, 0);
      expect(c.game.solid(at.x, at.z, 0.45), String(number)).toBe(false);
      expect(
        Math.abs(terrainHeight(at.x, at.z) - terrainHeight(origin[0], origin[1])),
      ).toBeLessThan(0.46);
    }
  }
});

test("supplemental roofs receive a real landing while an old ground save recovers only once", () => {
  const c = new Campus(new Scene(), new Game(), true);
  const g = c.game;
  c.place(3, 5, 1.2);
  c.base = 7;
  c.lot = "adjacent";
  c.rooftop = true;
  apartmentCourts(c, terrainHeight);
  expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop]).toEqual([3, 5, 1.2, 7, "adjacent", true]);
  const roof = roofMap();
  for (const [shape, items] of c.bins) {
    const mesh = new InstancedMesh(shape, new MeshLambertMaterial(), items.length);
    const indices: number[] = [];
    for (const [i, item] of items.entries()) {
      if (!item.rooftop) continue;
      mesh.setMatrixAt(i, item.matrix);
      indices.push(i);
    }
    roof.index(mesh, indices);
  }
  g.roofHeight = roof.height;
  g.roofSurface = roof.surfaces.height;
  const newWings = residencePlan.filter((_, i) => [16, 17].includes(apartmentNumbers[i]!));
  for (const [x, z, t, , depth] of [...shortWings, ...newWings, ...galleries.map((a) => a.lot)]) {
    const y = roof.surfaces.height(x, z, true)!;
    expect(y - terrainHeight(x, z), [x, z].join(",")).toBeGreaterThan(14);
    g.reset();
    g.restore({ ...g.snapshot(), player: { x, z, yaw: t }, flightY: y + 12 });
    g.toggleFlight();
    for (let i = 0; i < 550; i++) g.tick(1 / 60, 0, 0, false, false);
    expect(g.onRoof).toBe(true);
    g.restore(g.snapshot());
    expect(g.onRoof).toBe(true);
    expect(g.height).toBeCloseTo(y, 2);
    if (!g.solid(x, z, 0.34)) continue;
    g.reset();
    g.restore({ ...g.snapshot(), visited: [2, 6], player: { x, z, yaw: t } });
    expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
    expect(Math.hypot(g.player.x - x, g.player.z - z)).toBeLessThan(depth + 2);
    const saved = g.snapshot();
    expect(saved.visited).toEqual([2, 6]);
    g.restore(saved);
    expect(g.snapshot()).toEqual(saved);
  }
});
