import { drawSails, sails } from "../src/pages/home/sail-profile";
import { map, span } from "../src/pages/home/geography";
import { expect, test } from "bun:test";
import * as T from "three";
import { Campus, round } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { divider, huandaoVerge } from "../src/pages/home/huandao-verge";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { bridgeLightMap } from "../src/pages/home/bridge-illumination";
import { deckCuts } from "../src/pages/home/road-surfaces";
import { road, terrainHeight } from "../src/pages/home/relief";
import { distanceToSegment, type Outline } from "../src/pages/home/geography";

test("Huandao planting starts at the surveyed end and stays between both carriageways", () => {
  const sections = divider();
  const from = road(1329802045).at(-1)!;
  expect(sections[0]!.x).toEqual(from[0]);
  expect(sections[0]!.z).toBeCloseTo(197.48215, 4);
  expect(sections.at(-1)!.x).toEqual(128);
  const scene = new T.Scene();
  const c = new Campus(scene, new Game());
  // The waterfront loop just planted a tree in a different local frame.
  c.place(-30, 305, -0.86);
  c.base = 0.47;
  const paint = new GradedPaving(c);
  huandaoVerge(c, paint);
  paint.finish();
  expect(c.base).toBe(0.47);
  expect(c.project(0, 0)).toEqual({ x: 0, z: 0 });
  const shrubs = c.bins.get(round)!;
  const trace: Outline = sections.map(({ x, z }) => [x, z]);
  expect(shrubs.length).toBeGreaterThan(320);
  const position = new T.Vector3();
  for (const shrub of shrubs) {
    const { x, y, z } = position.setFromMatrixPosition(shrub.matrix);
    const gap = Math.min(...trace.slice(1).map((b, i) => distanceToSegment(x, z, trace[i]!, b)));
    expect(gap).toBeLessThan(0.001);
    expect(y - terrainHeight(x, z)).toBeCloseTo(0.31, 4);
  }
});

test("mitred kerbs meet on both sides of a bend", () => {
  const cuts = deckCuts([
    [0, 0],
    [12, 0],
    [12, 5],
  ]);
  expect(cuts.map((c) => c.run)).toEqual([0, 12, 5]);
  expect(cuts[1]!.at(1, 4)).toEqual([11, 4, 1]);
  expect(cuts[1]!.at(-1, 4)).toEqual([13, 4, -1]);
});

test("pier lights, low parapets and high parapets project to distinct channels, without seams", () => {
  const p: [number, number, number] = [-1199.5, 10, 100.5];
  const tex = bridgeLightMap([
    [p, p],
    [
      [-1217.5, 14.8, 130.5],
      [-1170.5, 14.8, 130.5],
    ],
    [
      [-1217.5, 4.43, 160.5],
      [-1170.5, 4.43, 160.5],
    ],
  ]);
  const { width, height, data } = tex.image;
  expect(width).toBe(1664);
  expect(height).toBe(704);
  const pixel = (x: number, z: number) => {
    const i = ((z + 320) * width + x + 1920) * 4;
    return Array.from(data!.slice(i, i + 4));
  };
  expect(pixel(-1200, 100)).toEqual([0, 255, 0, 255]);
  for (let x = -1218; x <= -1171; x++) {
    expect(pixel(x, 130)[0]).toBeGreaterThan(215);
    expect(pixel(x, 130)[2]).toBe(0);
    expect(pixel(x, 160)[2]).toBeGreaterThan(215);
    expect(pixel(x, 160)[0]).toBe(0);
  }
  expect(pixel(-1920, 100)).toEqual([0, 0, 0, 0]);
  expect(pixel(-257, 100)).toEqual([0, 0, 0, 0]);
  tex.dispose();
});

test("mapped sail shells follow both distinct footprints and support the two tips", () => {
  const scene = new T.Scene(),
    c = new Campus(scene, new Game());
  c.place(50, -71, 0.4);
  c.lot = "prior";
  c.base = 17;
  drawSails(c, terrainHeight);
  expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop]).toEqual([
    50,
    -71,
    0.4,
    17,
    "prior",
    false,
  ]);
  expect(sails.map((t) => t.id).sort()).toEqual([564921671, 564921672]);
  const skins = [...c.bins].filter(([, items]) => items[0]?.rooftop);
  expect(skins.length).toBe(2);
  for (const [i, t] of sails.entries()) {
    const [, height, ring] = map.buildings.find(([id]) => id === t.id)!;
    expect(t.p).toEqual(ring);
    expect(t.h).toBe(height);
    const { x, z } = span(ring);
    const [geo, items] = skins[i]!;
    const m = items[0]!.matrix;
    const pos = geo.getAttribute("position"),
      n = ring.length;
    const world = (k: number) => new T.Vector3().fromBufferAttribute(pos, k).applyMatrix4(m);
    expect(pos.count).toBe(67 * n);
    const first = world(66 * n),
      crown = new T.Box3();
    for (let j = 0; j < n; j++) {
      const p = world(j),
        end = world((j + 1) % n);
      expect(p.x).toBeCloseTo(ring[j]![0], 4);
      expect(p.z).toBeCloseTo(ring[j]![1], 4);
      for (let k = 0; k <= 60; k++) {
        const q = p.clone().lerp(end, k / 60);
        expect(terrainHeight(q.x, q.z) - q.y).toBeGreaterThan(0.07);
      }
      const tip = world(j + 66 * n);
      expect(tip.y).toBeCloseTo(terrainHeight(x, z) + height, 4);
      crown.expandByPoint(tip);
    }
    expect(crown.max.x).toBeLessThan(x - 5);
    expect(crown.max.z).toBeLessThan(z - 6);
    const centre = crown.getCenter(new T.Vector3());
    const metal = new T.MeshBasicMaterial({ side: T.FrontSide });
    const skin = new T.Mesh(geo, metal);
    skin.applyMatrix4(m);
    skin.updateMatrixWorld();
    const probe = (a: T.Vector3) =>
      new T.Raycaster(new T.Vector3(a.x, 350, a.z), new T.Vector3(0, -1, 0)).intersectObject(skin);
    expect(probe(centre)[0]?.point.y).toBeCloseTo(first.y, 3);
    expect(probe(new T.Vector3(x + 60, 350, z))).toHaveLength(0);
    // Every joint on the closed skin has two faces and opposing winding.
    const edges = new Map<string, number[]>();
    const indices = geo.index!;
    for (let a = 0; a < indices.count; a += 3)
      for (let b = 0; b < 3; b++) {
        const u = indices.getX(a + b),
          v = indices.getX(a + ((b + 1) % 3));
        const key = Math.min(u, v) + "/" + Math.max(u, v);
        const list = edges.get(key) ?? [];
        list.push(Math.sign(u - v));
        edges.set(key, list);
      }
    for (const edge of edges.values()) expect(edge.sort()).toEqual([-1, 1]);
    metal.dispose();
  }
});
