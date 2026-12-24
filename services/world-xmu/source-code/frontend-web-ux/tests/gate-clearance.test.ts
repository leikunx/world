import { expect, test } from "bun:test";
import { gates, gatePoint } from "../src/pages/home/gates";
import { inGateApproach } from "../src/pages/home/gate-clearance";
import { distanceToSegment, map } from "../src/pages/home/geography";
import { grid, terrainHeight } from "../src/pages/home/relief";
import { surfaceHeight, surfaceRoads } from "../src/pages/home/paving";

test("gate clearance rotates with every entrance and narrows towards the street", () => {
  for (const g of gates) {
    for (const v of [-6, 0, 4, 19]) expect(inGateApproach(gatePoint(g, 0, v))).toBe(true);
    for (const side of [-1, 1]) {
      const edge = (side * g.width) / 2;
      expect(inGateApproach(gatePoint(g, edge * 0.95, 0))).toBe(true);
      expect(inGateApproach(gatePoint(g, edge, 16))).toBe(false);
      expect(inGateApproach(gatePoint(g, edge + side, 0))).toBe(false);
      expect(inGateApproach(gatePoint(g, edge + side, 0), 2)).toBe(true);
    }
    for (const v of [-16, 27]) expect(inGateApproach(gatePoint(g, 0, v))).toBe(false);
  }
});

test("clear the seafront hedge and roadside trunks while retaining the flanking trees", () => {
  for (const [x, z] of [
    [97, 326.3],
    [90.8, 324.5],
    [-1088.5, -4.5],
    [-1098.3, -10.9],
    [-1010.1, 46.4],
    [909.21, -239.91], // 海韵北区沿街树列与入口交点
    [1110.2, -229.6],
  ] as const)
    expect(inGateApproach({ x, z }, 2)).toBe(true);
  expect(inGateApproach({ x: 80.2, z: 321.5 }, 2)).toBe(false);
  expect(inGateApproach({ x: -1108.1, z: -17.2 }, 2)).toBe(false);
});

test("the entire sloped Haibin approach crosses the gate on the terrain grid", () => {
  const [, width, , route] = map.roads.find(([id]) => id === 166300027)!;
  const [start, edge] = route;
  const { x, z } = gates.find((g) => g.id === "haibin")!;
  expect(start).toEqual(route[0]);
  expect(edge![1] + width / 2).toBeLessThanOrEqual(grid.z + grid.step * grid.rows);
  expect(terrainHeight(x, z)).toBeCloseTo(11.8, 1);
  expect(terrainHeight(...edge!)).toBeGreaterThan(terrainHeight(...start!) + 6);
  expect(distanceToSegment(x, z, start!, edge!)).toBeLessThan(0.4);
});

test("the South Gate plaza and dormitory passage connect to the adjacent street or footpath", () => {
  const south = gates.find((g) => g.id === "south")!;
  const apartments = gates.find((g) => g.id === "apartments")!;
  for (const [gate, u, v, height] of [
    [south, 0, 20, 0.002],
    [south, 4, -11.5, -0.03],
    [apartments, 0, -17, -0.03],
    [apartments, 7.5, -22.9, -0.03],
  ] as const) {
    const { x, z } = gatePoint(gate, u, v);
    expect(surfaceHeight(x, z)).toBe(height);
  }
});

test("the student gate walk joins the public road and upper drive at both ends", () => {
  const path = (id: number) => surfaceRoads.find(([key]) => key === id)![3];
  const walk = path(-103);
  const gate = gates.find((g) => g.id === "apartments")!;
  expect(distanceToSegment(gate.x, gate.z, walk[0]!, walk[1]!)).toBeLessThan(0.01);
  for (const [p, id] of [
    [walk[0]!, 127162568],
    [walk.at(-1)!, -203],
  ] as const) {
    const road = path(id);
    const miss = Math.min(...road.slice(1).map((b, i) => distanceToSegment(...p, road[i]!, b)));
    expect(miss).toBeLessThan(0.01);
  }
});
