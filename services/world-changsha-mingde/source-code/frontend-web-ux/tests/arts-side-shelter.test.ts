import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import { artsSideRoof } from "../src/arts-side-shelter";
import { coveredWalk } from "../src/covered-walk";
import { laterBend, landscapeRevision } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, landOrFly, move, readSave } from "../src/navigation";
import { clear } from "../src/path";
import { line, type Point } from "../src/site";

test("the narrow roof runs continuously between the two mapped contacts at both detail levels", () => {
  if (!laterBend) return;
  const materials = Object.fromEntries(
    ["plain", "flagstone", "path", "brick", "stone", "shadow", "lantern", "roof"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  const [east, west] = line(470178187);
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    coveredWalk(b);
    const roofs = [...b.items.values()]
      .filter(({ mat, shape }) => mat.name === "roof" && shape === "block")
      .flatMap(({ matrices }) => matrices)
      .filter(({ elements: m }) => Math.abs(m[14] - 51.2) < 0.15);
    expect(roofs).toHaveLength(1);
    const m = roofs[0]!.elements;
    for (const [sign, point] of [
      [1, east!],
      [-1, west!],
    ] as const) {
      expect(m[12] + (sign * m[0]) / 2).toBeCloseTo(point[0], 7);
      expect(m[14] + (sign * m[2]) / 2).toBeCloseTo(point[1], 7);
    }
    expect(m[13] + m[5] / 2).toBeCloseTo(artsSideRoof.top, 7);
    expect(Math.hypot(m[8], m[10])).toBeLessThan(3.3);
    const posts = [...b.items.values()]
      .filter(({ mat }) => mat.name === "plain")
      .flatMap(({ matrices }) => matrices)
      .filter(({ elements: m }) => Math.abs(m[5] - 3.62) < 1e-8 && m[12] > 42 && m[12] < 50);
    expect(posts).toHaveLength(2);
    for (const { elements: m } of posts) expect(allowed(m[12], m[14])).toBeFalse();
  }
});

test("the arts turn and main corridor turn remain walkable and keep saved poses", () => {
  if (!laterBend) return;
  const way: Point[] = [
    [45, 49.2],
    [47.7, 51.1],
    [49.6, 51.1],
    [57.45, 51.1],
    [58, 51.1],
    [58, 54.8],
  ];
  const st = { ...initial(), x: way[0]![0], z: way[0]![1], dusk: true, visited: ["arts"] };
  for (const target of [...way.slice(1), ...way.slice(0, -1).reverse()]) {
    const from: Point = [st.x, st.z];
    expect(clear(from, target)).toBeTrue();
    for (let i = 1; i <= 100; i++) {
      const x = from[0] + ((target[0] - from[0]) * i) / 100;
      const z = from[1] + ((target[1] - from[1]) * i) / 100;
      expect(footstep(st, x, z)).toBeTrue();
    }
    expect(readSave(JSON.stringify({ v: 1, layout: 6, landscape: 7, ...st }))).toEqual(st);
  }
});

test("flight passes under and over the roof while vertical movement and old saves respect it", () => {
  if (!laterBend) return;
  const { x, z } = artsSideRoof;
  expect(allowed(x, z, 1.65)).toBeTrue();
  expect(allowed(x, z, 2)).toBeFalse();
  expect(allowed(x, z, 3.65)).toBeFalse();
  expect(allowed(x, z, 4)).toBeTrue();
  expect(allowed(x, z - 2.3, 2)).toBeTrue();
  expect(landOrFly({ ...initial(), x, z })).toBeFalse();
  expect(landOrFly({ ...initial(), x, z, altitude: 4, flying: true })).toBeFalse();
  const below = { ...initial(), x, z, altitude: 1.6, flying: true, yaw: Math.PI / 2 };
  const above = { ...below, altitude: 4 };
  move(below, 0.1, 1, 0, 1);
  move(above, 0.1, 1, 0, -1);
  expect(below.x).toBeCloseTo(x + 1.9);
  expect(above.x).toBeCloseTo(x + 1.9);
  expect(below.altitude).toBe(1.6);
  expect(above.altitude).toBe(4);

  for (const altitude of [2, 3.65]) {
    const st = { ...initial(), x, z, altitude, flying: true, dusk: true, visited: ["arts"] };
    const load = (landscape: number) =>
      readSave(JSON.stringify({ v: 1, layout: 6, landscape, ...st }));
    const recovered = load(7)!;
    expect(load(landscapeRevision)).toBeUndefined();
    expect(recovered).toEqual({ ...st, altitude: altitude === 2 ? 1.68 : 3.87 });
    expect(readSave(JSON.stringify({ v: 1, ...st }))).toEqual(recovered);
    expect(allowed(recovered.x, recovered.z, recovered.altitude)).toBeTrue();
  }
  const blocked = { ...initial(), x: 57.45, z, flying: true, altitude: 3 };
  expect(readSave(JSON.stringify({ v: 1, layout: 6, landscape: 7, ...blocked }))).toBeUndefined();
});
