import { test, expect } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";
import { Ground } from "../ground.js";
import { RoadNetwork } from "../network.js";
import { decode } from "../mesh";
import places from "../../../data/places.json";
import meta from "../../../data/scene.json";
const root = resolve(import.meta.dir, "../../../models");
const bytes = (name: string) => gunzipSync(readFileSync(resolve(root, name)));
const data = (name: string) => JSON.parse(bytes(name).toString("utf8"));
const loaded = new Map();
function floor(x: number, y: number) {
  const { cell, origin, row } = meta;
  const id = Math.floor((x - origin) / (3 * cell)) + row * Math.floor((y - origin) / (3 * cell));
  if (!loaded.has(id)) loaded.set(id, new Ground(data("floor-" + id + ".bin")));
  return loaded.get(id).floor(x, y);
}
test("all mapped arrival points have ground and room for a first step", () => {
  expect(places.length).toBe(378);
  expect(data("places.bin")).toEqual(places);
  const bad = [];
  for (const p of places) {
    const [x, y, yaw] = p.slice(7, 10) as number[];
    for (const s of [0, 0.25, 0.6])
      if (floor(x + s * Math.sin(yaw), y + s * Math.cos(yaw)) < 0) {
        bad.push([p[2], s]);
        break;
      }
  }
  expect(bad).toEqual([]);
});
test("gate centre planter blocks movement, both lanes remain continuous in both directions", () => {
  for (const u of [-3, 3])
    for (const sign of [1, -1])
      for (let i = 0; i <= 185; i++) {
        const v = sign * (i / 4 - 21),
          x = -360.988 + u * Math.cos(0.355) - v * Math.sin(0.355),
          y = -571.699 + u * Math.sin(0.355) + v * Math.cos(0.355);
        expect(floor(x, y)).toBeGreaterThanOrEqual(0);
      }
  expect(floor(-360.988, -571.699)).toBe(-1);
  expect(floor(-442.47, -267.946)).toBe(-1);
});
test("source path network connects main landmarks with vehicle-specific costs", () => {
  const net = data("paths.bin");
  expect(net.nodes.length).toBe(9494);
  expect(net.links.length).toBe(9806);
  for (const mask of [1, 2, 4]) {
    const g = new RoadNetwork(net, mask);
    const start = g.snap([-353.34, -592.33]),
      end = g.snap([296, 297.392]);
    expect(g.path(start, end).length).toBeGreaterThan(50);
    // The inbound bike and car lanes at the gate are one-way. The
    // source router uses a nearby reachable exit for the return leg.
    const back = g.path(end, start, new Map());
    expect(back.length).toBeGreaterThan(50);
    const [x, y] = back.at(-1);
    expect(Math.hypot(x - net.nodes[start][0], y - net.nodes[start][1])).toBeLessThan(8);
    if (mask !== 1) expect(g.path(end, start)).toHaveLength(0);
  }
});
test("full resolution resources carry all source faces and site IDs, with no duplicate gate", () => {
  let triangles = 0;
  const sites = new Set<number>();
  for (const name of readdirSync(root).filter((p) => /^(gate|cell-\d+|item-\d+)\.bin$/.test(p))) {
    const blob = bytes(name);
    for (const mesh of decode(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.length))) {
      for (const { site } of mesh.spans) sites.add(site);
      triangles += mesh.index.length / 3;
      if (!mesh.position.every(Number.isFinite)) throw Error(name);
    }
  }
  // The uniform 16 km ground plane is regenerated as a single Three.js plane.
  expect(triangles + 2).toBe(meta.triangles);
  expect(sites.size).toBe(378);
  expect(data("gallery.bin").length).toBe(352);
}, 15000);

import { motion } from "../movement";
import type { Waypoints } from "../tour";
test("each tour clears its actual terrain seams in either direction at multiple frame rates", () => {
  const tours = data("walkways.bin") as Waypoints;
  expect(tours.journeys).toHaveLength(5);
  const point = (i: number) => places[i - 1].slice(7, 9);
  const covered = new Set();
  for (const trip of tours.journeys) {
    for (const direction of [1, -1]) {
      const ids = direction === 1 ? trip.places : [...trip.places].reverse();
      const [x, y] = point(ids[0]) as number[];
      for (const hz of [24, 60]) {
        const p = { x, y, yaw: 0, pitch: 0, altitude: 0, mode: "walk" as const, third: false };
        const traveler = motion(p, floor);
        let length = 0;
        for (let j = 1; j < ids.length; j++) {
          const from = ids[j - 1],
            to = ids[j];
          const edge =
            tours.edges.find((e) => e.from === from && e.to === to) ??
            tours.edges.find((e) => e.from === to && e.to === from);
          if (!edge) throw Error("Missing edge " + from + " → " + to);
          covered.add(edge);
          const line = edge.from === from ? edge.points : edge.points.slice().reverse();
          expect(line[0]).toEqual(point(from));
          expect(line.at(-1)).toEqual(point(to));
          for (const [u, v] of line.slice(1)) {
            length += Math.hypot(u - p.x, v - p.y);
            for (let guard = 0; Math.hypot(u - p.x, v - p.y) > 0.0001; guard++) {
              const dx = u - p.x,
                dy = v - p.y,
                d = Math.min(8.4 / hz, Math.hypot(dx, dy));
              if (guard > 10000 || !traveler.trace(dx, dy, d, 1 / hz))
                throw Error(
                  trip.name + " " + from + " → " + to + " blocked at " + JSON.stringify(p),
                );
            }
          }
          expect(p.x).toBeCloseTo(point(to)[0] as number, 4);
          expect(p.y).toBeCloseTo(point(to)[1] as number, 4);
        }
        expect(traveler.pace).toBeCloseTo(length, 4);
        expect(traveler.blocked).toBe(false);
      }
    }
  }
  expect(covered.size).toBe(tours.edges.length);
}, 20000);

test("the library flower bed and lake reject footsteps but leave room for the chase camera", () => {
  for (const [x, y] of [
    [298.16408, 291.79586],
    [-442.47, -267.946],
  ]) {
    expect(floor(x, y)).toBe(-1);
    const id =
      Math.floor((x - meta.origin) / (3 * meta.cell)) +
      meta.row * Math.floor((y - meta.origin) / (3 * meta.cell));
    const top = loaded.get(id).floor(x, y, true);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(1.7);
  }
});
