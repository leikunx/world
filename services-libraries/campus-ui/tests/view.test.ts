import { expect, test } from "bun:test";
import { readView, viewLink } from "../src/atlas";

const spot = { key: "west", name: "West", x: 10, z: -2, w: 12, d: 8, category: "gate" };
const pose = [12.34567, 62, -3, 4, 2.1, -1];
const base = () => new URL("https://example.org/map?mode=sandbox");
const current = { places: [spot], selected: spot, angle: 0, camera: pose, layers: "010" };

test("a listed place retains its key, angle, camera and layer order", () => {
  const url = new URL(viewLink(base(), current));
  expect(url.search).toBe(
    "?mode=sandbox&place=west&angle=1&camera=12.346%2C62.000%2C-3.000%2C4.000%2C2.100%2C-1.000&layers=010",
  );
  expect(readView(url.searchParams)).toEqual({
    point: undefined,
    angle: 0,
    camera: [12.346, 62, -3, 4, 2.1, -1],
  });
  const clone = new URL(viewLink(base(), { ...current, selected: { ...spot }, angle: 3 }));
  expect(clone.searchParams.has("place")).toBe(false);
  expect(readView(clone.searchParams).angle).toBe(3);
});

test("a custom point keeps its full precision independently of the camera", () => {
  const custom = { ...spot, key: "custom", x: -1.23456, z: 0.000002 };
  const url = new URL(viewLink(base(), { ...current, selected: custom, angle: 2 }));
  expect(url.searchParams.has("place")).toBe(false);
  expect(url.searchParams.get("point")).toBe("-1.23456,0.000002");
  expect(readView(url.searchParams).point).toEqual([custom.x, custom.z]);
  const none = new URL(viewLink(base(), { ...current, selected: undefined }));
  expect(none.searchParams.has("point")).toBe(false);
  expect(none.searchParams.has("place")).toBe(false);
});

test("an invalid camera cannot discard a valid point or angle", () => {
  const q = new URLSearchParams("angle=2&angle=1&point=4,5&point=12,7");
  for (const value of [
    "",
    "1,2,3",
    "0,50,0,1,2,3,4",
    "0,1,3,2,1,4",
    "0,1,3,2,2,4",
    "10000,10,1,0,0,0",
    "0,20,-10000,1,0,2",
    "0,50,0,-2500,0,0",
    "0,50,0,0,0,2500",
    "0,10,0,NaN,0,0",
    "0,Infinity,0,0,0,0",
  ]) {
    q.set("camera", value);
    expect(readView(q)).toEqual({ point: [4, 5], angle: 1, camera: undefined });
  }
  q.set("camera", "9999.9,50,-9999.9,-2499.9,0,2499.9");
  q.set("point", "4,5,6");
  for (const value of ["", "0", "2.5", "-1", "5", "NaN"]) {
    q.set("angle", value);
    expect(readView(q)).toEqual({
      angle: undefined,
      point: undefined,
      camera: [9999.9, 50, -9999.9, -2499.9, 0, 2499.9],
    });
  }
});

test("legacy numeric spelling and empty fields still use Number conversion", () => {
  const q = new URLSearchParams("point=,0x10&angle=3e0&camera=,3,2,1,,");
  expect(readView(q)).toEqual({ point: [0, 16], angle: 2, camera: [0, 3, 2, 1, 0, 0] });
});
