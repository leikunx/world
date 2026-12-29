import { expect, test } from "bun:test";
import { placeDirectory, type PlaceEntry } from "../src/places";

const at = { x: 5, z: -7 };
const entry = (key: string, x: number, z: number) => ({
  key,
  x,
  z,
  name: key,
  w: 5,
  d: 5,
  category: "hall",
});
const gate = { ...entry("east", 60, 70), landing: { x: 2, z: -3 } };
const hall = entry("west", 5, -2);
const garden = entry("park", 6, -7);
const places = [gate, hall, garden];
const { nearest } = placeDirectory<PlaceEntry>(places, places, () => true);

test("skip visited keys in place, keeping the first eligible entrance on a tie", () => {
  const seen = ["park", "park", "unknown"];
  expect(nearest(at).place).toBe(garden);
  const remaining = nearest(at, places, seen);
  expect(remaining.place).toBe(gate);
  expect(remaining.dist).toBe(5);
  expect(nearest(at, [garden, hall, gate], seen).place).toBe(hall);
  seen.push("east");
  expect(nearest(at, undefined, seen).place).toBe(hall);
  seen.push("west");
  expect(nearest(at, places, seen)).toEqual({ place: undefined, dist: Infinity });
  expect(nearest(at, [], [])).toEqual({ place: undefined, dist: Infinity });
  seen.length = 0;
  expect(nearest(at, places, seen).place).toBe(garden);
  expect(places).toEqual([gate, hall, garden]);
});

test("the two axes bound the search without replacing exact landing distances", () => {
  const close = entry("closer", 7, -6);
  const diagonal = entry("diagonal", 7, -5);
  const far = entry("far", -200, -7);
  const hit = nearest(at, [hall, far, close, diagonal, gate], []);
  expect(hit.place).toBe(close);
  expect(hit.dist).toBe(Math.hypot(2, 1));
  const exact = entry("coincident", 5, -7);
  expect(nearest(at, [close, exact, { ...exact }]).place).toBe(exact);
  const huge = entry("wide", 2e180, 3e180);
  const tiny = entry("narrow", -4e-200, 2e-200);
  for (const point of [huge, tiny]) {
    const match = nearest({ x: 0, z: 0 }, [entry("other", point.x * 2, point.z * 3), point]);
    expect(match.place).toBe(point);
    expect(match.dist).toBe(Math.hypot(point.x, point.z));
  }
});

test("a blocked key excludes every matching object without dropping other candidates", () => {
  const twin = entry("park", 5, -7);
  const only = entry("other", 5, -13);
  const list = [garden, twin, only];
  const skip = Object.freeze(["park"]);
  expect(nearest(at, list, skip).place).toBe(only);
  expect(nearest(at, list, skip).dist).toBe(6);
  expect(nearest(at, list).place).toBe(twin);
  expect(nearest(at, list, ["Park"]).place).toBe(twin);
  expect(nearest(at, list, ["other"]).place).toBe(twin);
});

test("a point just inside the current radius can win on either axis", () => {
  const x = entry("horizontal", at.x - 4.999, at.z);
  const z = entry("vertical", at.x, at.z + 4.999);
  for (const p of [x, z]) {
    const best = nearest(at, [garden, gate, p], ["park"]);
    expect(best.place).toBe(p);
    expect(best.dist).toBeCloseTo(4.999, 10);
  }
  const mirrored = entry("mirror", at.x + 4, at.z - 3);
  expect(nearest(at, [gate, mirrored]).place).toBe(gate);
  expect(nearest(at, [mirrored, gate]).place).toBe(mirrored);
});
