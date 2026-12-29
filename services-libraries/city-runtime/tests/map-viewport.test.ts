import { expect, test } from "bun:test";
import { mapViewport } from "../src/map-gestures";

const View = mapViewport({ minX: -70, maxX: 120, minZ: -100, maxZ: 180 }, 0.25, 12);

test("a viewport projects east to the right and south down, with independent origins", () => {
  const a = new View();
  const b = new View();
  expect([a.width, a.height, a.x, a.z, a.scale, a.minScale, a.maxScale]).toEqual([
    0, 0, 0, 0, 1, 0.25, 12,
  ]);
  a.width = 321;
  a.height = 567;
  a.scale = 2;
  a.move(-50, -20);
  expect(a.pixel(25, 10)).toEqual([160.5, 283.5]);
  expect(a.pixel(21, 15)).toEqual([152.5, 293.5]);
  expect(b.pixel(21, 15)).toEqual([21, 15]);
});

test("the map stays under the pointer at both scale limits and after a resize", () => {
  const view = new View();
  view.width = 300;
  view.height = 500;
  view.zoom(2, 180, 240);
  expect(view.pixel(30, -10)).toEqual([180, 240]);
  view.zoom(30, 180, 240);
  expect(view.scale).toBe(12);
  expect(view.pixel(30, -10)).toEqual([180, 240]);
  view.width = 420;
  view.height = 300;
  view.minScale = 0.5;
  view.zoom(0.001, 240, 140);
  expect(view.scale).toBe(0.5);
  expect(view.pixel(30, -10)).toEqual([240, 140]);
  const center = [view.x, view.z];
  view.zoom(1.5);
  expect([view.x, view.z]).toEqual(center);
});

test("each world supplies its own pan bounds and zoom range", () => {
  const Detail = mapViewport({ minX: -20, maxX: 10, minZ: -12, maxZ: 15 }, 0.4, 5);
  const small = new Detail();
  const large = new View();
  for (const view of [small, large]) view.move(999, -999);
  expect([small.x, small.z]).toEqual([-20, 15]);
  expect([large.x, large.z]).toEqual([-70, 180]);
  small.zoom(10, 200, -300);
  expect([small.x, small.z, small.scale]).toEqual([10, -12, 5]);
  small.zoom(0);
  expect(small.scale).toBe(0.4);
});
