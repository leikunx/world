import { test, expect } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";
import { Ground, wenjunOccluders } from "../ground.js";
import { clearance, motion } from "../movement";
import { RoadNetwork } from "../network.js";
import { decode } from "../mesh";
import places from "../../../data/places.json";
import meta from "../../../data/scene.json";
const root = resolve(import.meta.dir, "../../../models");
const bytes = (name: string) => gunzipSync(readFileSync(resolve(root, name)));
const data = (name: string) => JSON.parse(bytes(name).toString("utf8"));
const loaded = new Map();
function floor(x: number, y: number, forCamera = false) {
  const { cell, origin, row } = meta;
  const id = Math.floor((x - origin) / (3 * cell)) + row * Math.floor((y - origin) / (3 * cell));
  if (!loaded.has(id)) loaded.set(id, new Ground(data("floor-" + id + ".bin")));
  return loaded.get(id).floor(x, y, forCamera);
}
test("the camera clears the Jingjing beds and stops short of the Siyuandi roof", () => {
  expect(floor(-411.87, -528.19)).toBe(-1);
  expect(floor(-411.87, -528.19, true)).toBeCloseTo(0.58, 3);
  expect(floor(-115.43, 447.397)).toBeGreaterThanOrEqual(0);
  expect(floor(-115.43, 447.397, true)).toBe(-1);
});
test("the Wenjun curb has five parked cars, a notice case and seven lamp posts", () => {
  // Independent local coordinates from dorm_east.py. The car bodies share
  // the street mesh and are absent from the park12 instance catalogue.
  const at = (u: number, v: number, camera = false) =>
    floor(
      -139.911 + 0.93295848427 * u - 0.35998398107 * v,
      365.971 + 0.35998398107 * u + 0.93295848427 * v,
      camera,
    );
  for (const [u, v] of [
    [51.108, 31.8],
    [51.151, 37.48],
    [51.19, 42.6],
    [51.397, 69.92],
    [51.439, 75.4],
  ]) {
    for (const offset of [-2, 0, 2]) expect(at(u, v + offset)).toBe(-1);
    expect(at(u, v, true)).toBeGreaterThanOrEqual(0);
  }
  for (const v of [34.64, 40.04, 72.66]) expect(at(51.31, v)).toBeGreaterThanOrEqual(0);
  for (let v = 7; v <= 80; v += 0.25) expect(at(49.3, v)).toBeGreaterThanOrEqual(0);
  expect(at(44.1, 31.88)).toBe(-1);
  expect(at(44.1, 31.88, true)).toBeCloseTo(1.43, 3);
  for (const v of [36.5, 40, 43.5]) expect(at(52.84, v)).toBe(-1);
  for (const v of [-13, 7.42, 20.1, 33.7, 46.02, 53.98, 73.6])
    expect(at(52.453 + 0.0076 * v, v)).toBe(-1);
});
test("only complete foreground props on Wenjun Road receive a camera mask", () => {
  for (const file of ["overview.bin", "area-98.bin", "cell-327.bin"]) {
    const b = bytes(file);
    const blocks = decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    const counts = new Map<string, number>();
    for (const block of blocks) {
      const mask = wenjunOccluders(block);
      if (!mask) continue;
      expect(block.key).toBe(327);
      expect(mask.length).toBe(block.position.length);
      const tag = (ix: number) => [mask[ix * 3], mask[ix * 3 + 1], mask[ix * 3 + 2]].join("/");
      for (let i = 0; i < block.index.length; i += 3) {
        const a = block.index[i],
          b = block.index[i + 1],
          c = block.index[i + 2];
        if (!(mask[3 * a + 2] || mask[3 * b + 2] || mask[3 * c + 2])) continue;
        const key = tag(a);
        if (key !== tag(b) || key !== tag(c)) throw Error("Partial face in " + file);
        counts.set(key, 1 + (counts.get(key) || 0));
      }
    }
    if (file === "cell-327.bin") {
      expect([...counts.values()].sort((a, b) => a - b)).toEqual([
        ...Array(14).fill(34),
        ...Array(7).fill(58),
        216,
        ...Array(5).fill(948),
      ]);
      // Every separate whitewashed trunk must match a real scaled tree.
      const layout = bytes("planting.bin");
      const props = Object.entries(meta.props);
      const sleeves = [...counts.entries()]
        .filter(([, n]) => n === 34)
        .map(([k]) => k.split("/").map(Number));
      for (let cursor = 0; cursor < layout.length; ) {
        const [name, [, extent]] = props[layout.readUInt16LE(cursor)];
        const n = layout.readUInt16LE(cursor + 2);
        cursor += 4;
        if (name === "tree_plane_near" || name === "tree_camphor_near") {
          for (let i = 0; i < n; i++) {
            const value = (k: number) => layout.readInt32LE(cursor + 4 * (i + n * k));
            const x = value(0) / 100,
              z = -value(1) / 100;
            const radius = (Math.max(extent[0], extent[1]) * value(4)) / 1000;
            const match = sleeves.findIndex(([a, b]) => Math.hypot(x - a / 32, z - b / 32) < 0.035);
            if (match < 0) continue;
            expect(Math.abs(sleeves[match][2] / 32 - radius)).toBeLessThan(0.017);
            sleeves.splice(match, 1);
          }
        }
        cursor += 20 * n;
      }
      expect(sleeves).toEqual([]);
    }
  }
});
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
test("Siyuan Gate stops a straight car at the planter and admits it on either side", () => {
  const [, , name, , , , , x, y, yaw] = places[338];
  expect(name).toBe("思源门");
  const start = { x: Number(x), y: Number(y), yaw: Number(yaw) };
  const c = Math.cos(start.yaw);
  const s = Math.sin(start.yaw);
  const throttle = { forward: 1, right: 0, rise: 0, turn: 0, fast: false, brake: false };
  // The desktop start looks straight at the medallion. A car is 1.70 m
  // wide, so the walking test's 3 m offset would clip a barrier island.
  function drive(offset: number, outbound: boolean, hz: number) {
    const along = outbound ? 44 : 0;
    const p = {
      x: start.x + c * offset + s * along,
      y: start.y - s * offset + c * along,
      yaw: start.yaw + (outbound ? Math.PI : 0),
      pitch: 0,
      altitude: 0,
      mode: "car" as const,
      third: true,
    };
    const vehicle = motion(p, floor);
    for (let tick = 0; tick < hz * 7 && vehicle.pace < 44; tick++) {
      vehicle.advance(1 / hz, throttle);
      if (vehicle.blocked) break;
    }
    expect(clearance(floor, p.x, p.y, p.yaw)).toBeGreaterThanOrEqual(0);
    return vehicle;
  }
  for (const hz of [24, 30, 60, 90, 120]) {
    const center = drive(0, false, hz);
    expect(center.blocked).toBe(true);
    // The front bumper stops before the planter within one 0.16 m substep.
    expect(center.pace).toBeGreaterThan(16.06);
    expect(center.pace).toBeLessThan(16.23);
    for (const offset of [-7.4, -2.3, 2.3, 7.4]) {
      for (const outbound of [false, true]) {
        const lane = drive(offset, outbound, hz);
        expect(lane.blocked).toBe(false);
        expect(lane.pace).toBeGreaterThanOrEqual(44);
      }
    }
  }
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
test("one-way exits never strand a rider leaving for the Main Library", () => {
  const graph = data("paths.bin");
  const point = (id: number) => places[id - 1].slice(7, 9) as number[];
  for (const mask of [2, 4]) {
    const roads = new RoadNetwork(graph, mask);
    const ids = new Map(roads.nodes.map((p, id) => [p, id]));
    const target = point(10);
    const end = roads.snap(target);
    for (const id of [218, 282, 340, 374]) {
      const start = point(id);
      const path = roads.route(start, target);
      expect(path.length).toBeGreaterThan(1);
      expect(path.at(-1)).toEqual(roads.nodes[end]);
      expect(Math.hypot(start[0] - path[0][0], start[1] - path[0][1])).toBeLessThan(65);
      for (let k = 1; k < path.length; k++) {
        const from = ids.get(path[k - 1]);
        const to = ids.get(path[k]);
        if (!roads.edges[from].some(([next]) => next === to)) {
          throw Error("Wrong-way navigation from " + id + " at " + from + " → " + to);
        }
      }
    }
    const gate = point(339);
    expect(roads.route(gate, target)).toEqual(roads.path(roads.snap(gate), end, new Map()));
  }
});
test("routing does not jump to an unrelated road across a disconnected stretch", () => {
  const graph = new RoadNetwork(
    {
      nodes: [
        [0, 0],
        [105, 0],
        [215, 0],
      ],
      links: [
        [1, 0, 4, 0],
        [1, 2, 4, 0],
      ],
    },
    4,
  );
  expect(graph.route([0, 0], [215, 0])).toEqual([]);
});
test("legal edges to and from the library and for every one-way detour", () => {
  const graph = data("paths.bin");
  const doors = places.map((p) => p.slice(7, 9) as number[]);
  const gap = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const mask of [1, 2, 4]) {
    const roads = new RoadNetwork(graph, mask);
    const ids = new Map(roads.nodes.map((p, id) => [p, id]));
    const nodes = doors.map((p) => roads.snap(p));
    function check(from: number, to: number) {
      const path = roads.route(doors[from], doors[to]);
      const trip = `#${from + 1} → #${to + 1}, mask ${mask}`;
      if (!path.length) throw Error("No route for " + trip);
      if (ids.get(path[0]) !== nodes[from] && gap(path[0], doors[from]) > 85)
        throw Error("Remote departure for " + trip);
      if (gap(path.at(-1), roads.nodes[nodes[to]]) > 85) throw Error("Remote arrival for " + trip);
      for (let i = 1; i < path.length; i++) {
        const a = ids.get(path[i - 1]),
          b = ids.get(path[i]);
        if (!roads.edges[a].some(([next]) => next === b))
          throw Error(`Illegal edge ${a} → ${b} for ${trip}`);
      }
    }
    // A directed flood from each door finds all reachable destinations
    // without running the full shortest-path search for every pair.
    let detours = 0;
    for (const [i, origin] of nodes.entries()) {
      check(i, 9);
      check(9, i);
      const seen = new Uint8Array(roads.nodes.length);
      const queue = [origin];
      seen[origin] = 1;
      for (const u of queue) {
        for (const [v] of roads.edges[u]) {
          if (seen[v]) continue;
          seen[v] = 1;
          queue.push(v);
        }
      }
      for (const [j, target] of nodes.entries()) {
        if (seen[target]) continue;
        check(i, j);
        detours++;
      }
    }
    if (mask === 1) expect(detours).toBe(0);
    else expect(detours).toBeGreaterThan(0);
  }
}, 30_000);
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
