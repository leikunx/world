import { expect, test } from "bun:test";
import { bearing, distance, placeDirectory, type PlaceEntry, type Point } from "../src/places";

const origin = { x: 0, z: 0 };
const gate = {
  ...origin,
  key: "west",
  name: "gatehouse",
  category: "stop",
  w: 8,
  d: 12,
  aliases: "entrance lobby",
  landing: { x: -3, z: 4 },
  view: 1,
};
const yard = {
  ...gate,
  key: "gate",
  name: "yard",
  category: "park",
  aliases: "green court",
  landing: { x: 5, z: 0 },
  view: 2,
};
const side = { ...gate, key: "side", name: "arch", landing: origin, view: 3 };
const all = Object.freeze([gate, yard, side]);
const directory = placeDirectory(all, [gate, yard], () => true);

test("lookup prefers exact keys and whole aliases to name prefixes", () => {
  const { findPlace } = directory;
  expect(findPlace(" GATE ")).toBe(yard);
  expect(findPlace("YARD")).toBe(yard);
  expect(findPlace("gat")).toBe(gate);
  expect(findPlace(" LoBbY ")).toBe(gate);
  expect(findPlace("lob")).toBeUndefined();
  expect(findPlace("green court")).toBeUndefined();
  expect(findPlace(" ")).toBeUndefined();
  expect(findPlace(null)).toBeUndefined();
});

test("search ignores whitespace and keeps local fields, filters and order", () => {
  const { searchPlaces } = directory;
  expect(searchPlaces("  en\tTR ance\nloB ")).toEqual([gate, side]);
  expect(searchPlaces(" G A T E ", "park")).toEqual([yard]);
  expect(searchPlaces("gate", "stop")[0]).toBe(gate);
  expect(searchPlaces("", "stop").map((p) => p.view)).toEqual([1, 3]);
  expect(searchPlaces("housewest")).toEqual([gate]);
  expect(searchPlaces("green", "stop")).toEqual([]);
  const matches = searchPlaces("  ");
  expect(matches).toEqual([gate, yard, side]);
  expect(Object.is(matches, all)).toBe(false);
});

test("nearest uses entrances and keeps the first landmark on a tie", () => {
  const { nearest } = directory;
  expect(nearest(origin).place).toBe(gate);
  expect(nearest(origin).dist).toBe(5);
  expect(nearest(origin, [yard, gate]).place).toBe(yard);
  expect(nearest(origin, [yard, side]).place).toBe(side);
  expect(nearest(origin, [])).toEqual({ place: undefined, dist: Infinity });
  expect(distance(yard.landing, gate.landing)).toBe(Math.sqrt(80));
  expect(bearing(origin, yard.landing)).toBe(Math.PI / 2);
  expect(bearing(origin, { x: 0, z: -1 })).toBe(0);
});

const entry: PlaceEntry = { ...origin, key: "test", name: "hall", category: "stop", w: 8, d: 12 };
const unbounded = placeDirectory([entry], [entry], () => true);

test("approach checks the local boundary before terrain and stops at the first match", () => {
  expect(directory.approach(gate, () => true)).toBe(gate.landing);
  expect(unbounded.nearest(origin)).toEqual({ place: entry, dist: 0 });
  const attempts: Point[] = [];
  const bounded = placeDirectory([entry], [entry], (x, z) => z < 14 && x <= 0);
  const hit = bounded.approach(entry, (x, z) => {
    attempts.push({ x, z });
    return true;
  });
  expect(attempts).toHaveLength(1);
  expect(hit?.x).toBeCloseTo(-11);
  expect(hit?.z).toBeCloseTo(0);
  const error = new Error("terrain unavailable");
  let caught: unknown;
  try {
    unbounded.approach(entry, () => {
      throw error;
    });
  } catch (reason) {
    caught = reason;
  }
  expect(caught).toBe(error);
});

test("rotated faces precede the bounded ring search around the chosen door", () => {
  const rotated = { ...entry, angle: Math.PI / 2 };
  const visits: Point[] = [];
  expect(
    unbounded.approach(rotated, (x, z) => {
      visits.push({ x, z });
      return false;
    }),
  ).toBeUndefined();
  expect(visits).toHaveLength(484);
  const rounded = visits.slice(0, 5).map(({ x, z }) => [Math.round(x) || 0, Math.round(z) || 0]);
  expect(rounded).toEqual([
    [14, 0],
    [0, -11],
    [0, 11],
    [-13, 0],
    [14, 3],
  ]);
  expect(visits[5]!.x).toBeCloseTo(14 + 3 * Math.sin(Math.PI / 8));
  expect(visits[20]!.z).toBeCloseTo(6);
  expect(distance(visits[0]!, visits[483]!)).toBeCloseTo(90);
  let count = 0;
  expect(directory.approach(gate, () => ++count === 5)).toEqual({ x: -3, z: 7 });
});
