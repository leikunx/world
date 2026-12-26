import { expect, test } from "bun:test";
import { trees } from "../src/plantings";
import { laneLights, versePath } from "../src/fixtures";
import { boundary, gap, inside, survey, pathWidth, type Point } from "../src/site";
import { allowed, footstep, initial, readSave } from "../src/navigation";
import { laterBend } from "../src/edition";

const added = trees.filter((t) => t.campusRow);
const nearest = (x: number, z: number, p: readonly Point[]) =>
  Math.min(...p.slice(1).map((b, i) => gap(x, z, p[i]!, b)));

test("the new rows stay inside the school, off the mapped paths and clear of the lamps", () => {
  if (!laterBend) {
    expect(added).toHaveLength(0);
    return;
  }
  const paths = survey.filter((t) => pathWidth(t.kind) > 0);
  expect(new Set(added.map((t) => t.seed)).size).toBe(added.length);
  for (const t of added) {
    const { x, z, h } = t;
    expect(inside(x, z, boundary)).toBeTrue();
    const roadGap = Math.min(...paths.map((p) => nearest(x, z, p.p) - pathWidth(p.kind) / 2));
    expect(roadGap).toBeGreaterThan(h * 0.035);
    expect(Math.min(...laneLights.map(([u, v]) => Math.hypot(x - u, z - v)))).toBeGreaterThan(1.55);
    expect(
      Math.min(...trees.filter((other) => other !== t).map((p) => Math.hypot(x - p.x, z - p.z))),
    ).toBeGreaterThan(2.7);
  }
});

test("the dormitory road edge stays passable past the new trunks", () => {
  if (!laterBend) return;
  expect(allowed(62.8, 36.36)).toBeTrue();

  const road = survey.find(({ id }) => id === "470178153")!;
  const a = road.p[1]!,
    b = road.p[2]!;
  const slope = (b[1] - a[1]) / (b[0] - a[0]);
  const offset = (pathWidth(road.kind) / 2 - 0.01) * Math.hypot(1, slope);
  const edge = (x: number) => a[1] + (x - a[0]) * slope + offset;
  const start = 62.3;
  const end = 138.9;
  const st = { ...initial(), x: start, z: edge(start) };
  for (let x = start; x <= end; x += 0.125) expect(footstep(st, x, edge(x))).toBeTrue();
  for (let x = end; x >= start; x -= 0.125) expect(footstep(st, x, edge(x))).toBeTrue();
});

test("the poetry wall leaves room for reading and crossing", () => {
  if (!laterBend) return;
  const spans = versePath.slice(-2);
  const a = spans[0]!,
    b = spans[1]!;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const panels = Math.round(length / 4.4);
  for (let i = 0; i < panels; i++) {
    const u = (i + 0.5) / panels;
    // Check the actual reading line in front of each panel.
    const x = a[0] + u * (b[0] - a[0]) - (2.9 * (b[1] - a[1])) / length;
    const z = a[1] + u * (b[1] - a[1]) + (2.9 * (b[0] - a[0])) / length;
    expect(allowed(x, z)).toBeTrue();
  }
  for (let x = 142; x <= 164; x += 0.125) expect(allowed(x, 69.6 + (x - 141) * 0.06)).toBeTrue();
});

test("only pre-planting saves may leave a new trunk, retaining flight height and collected stops", () => {
  if (!laterBend) return;
  const previousDormitoryTrunks = Array.from({ length: 20 }, (_, i) => ({
    x: 58.6 + 4.2 * (i + 1),
    z: 36.83 + 0.01 * (i + 1),
  }));
  for (const { x, z } of previousDormitoryTrunks) {
    const seed = (Math.round(100 * x) * 25331 + Math.round(100 * z)) >>> 0;
    expect(added.find((tree) => tree.seed === seed)).toMatchObject({ x, campusRow: "lane" });
  }
  for (const { x, z } of [...added, ...previousDormitoryTrunks])
    for (const altitude of [0, 2.25]) {
      const saved = {
        ...initial(),
        v: 1,
        layout: 6,
        landscape: 6,
        visited: ["gate"],
        yaw: -1.072,
        pitch: 0.34,
        dusk: true,
        x,
        z,
        altitude,
        flying: altitude > 0,
      };
      expect(allowed(x, z, altitude)).toBeFalse();
      const next = readSave(JSON.stringify(saved))!;
      expect(next).toMatchObject({
        yaw: saved.yaw,
        pitch: saved.pitch,
        dusk: true,
        visited: ["gate"],
        altitude,
        flying: saved.flying,
      });
      expect(Math.hypot(next.x - x, next.z - z)).toBeLessThanOrEqual(0.81);
      expect(allowed(next.x, next.z, next.altitude)).toBeTrue();
      expect(readSave(JSON.stringify({ ...saved, landscape: 7 }))).toBeUndefined();
    }
});

test("the whole diagonal approach to the staff dining hall stays clear, including its edges", () => {
  // Follow the paving across the lawn and continue to the open door, off the surveyed road.
  const start: Point = [5.12, 122.6],
    end: Point = [16.7, 119];
  for (const { x, z, h } of trees) {
    expect(gap(x, z, start, end)).toBeGreaterThan(2.85 / 2 + h * 0.035);
  }
  for (let i = 0; i <= 120; i++) {
    const x = start[0] + ((end[0] - start[0]) * i) / 120,
      z = start[1] + ((end[1] - start[1]) * i) / 120;
    for (const offset of [-1, 0, 1])
      expect(allowed(x + offset * 0.297, z + offset * 0.955)).toBeTrue();
  }
  for (let x = end[0]; x <= 23.5; x += 0.1) expect(allowed(x, 119)).toBeTrue();
});
