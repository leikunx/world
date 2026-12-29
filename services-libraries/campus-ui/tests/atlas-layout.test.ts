import { expect, test } from "bun:test";
import { atlasLayout } from "../src/atlas";

function scene() {
  let route: string | null = null;
  const writes: string[] = [];
  const line = {
    getAttribute: () => route,
    setAttribute: (name: string, value: string) => {
      expect(name).toBe("d");
      route = value;
      writes.push(value);
    },
  };
  type Point = { x: number; y: number; z: number };
  const layout = atlasLayout(line, (point: Point) => point);
  const at = (x: number, y: number, z = 0, width = 32, height = 24) =>
    layout.label({ x: x / 128 - 1, y: 1 - y / 128, z }, width, height);
  layout.begin(256, 256, []);
  return { layout, writes, at };
}

test("break the route at clipped points and update the path only on pixel changes", () => {
  const { layout, writes } = scene();
  const route = [
    { x: -1, y: 0.5, z: 1 },
    { x: 0, y: -1, z: -1 },
    { x: 0.25, y: 0, z: 1.001 },
    { x: 0.5, y: 0.5, z: 0 },
    { x: 0.75, y: 0.5, z: -1.001 },
    { x: 1.5, y: 0, z: 0 },
  ];
  layout.begin(201, 100, route);
  expect(writes).toEqual(["M0 25L101 100M151 25M251 50"]);
  layout.begin(201, 100, route);
  expect(writes).toHaveLength(1);
  layout.begin(100, 201, route);
  expect(writes.at(-1)).toBe("M0 50L50 201M75 50M125 101");
  layout.begin(100, 201, [{ x: 0, y: 0, z: -3 }]);
  expect(writes.at(-1)).toBe("");
  layout.begin(100, 201, []);
  expect(writes).toHaveLength(3);
});

test("clip after rounding and preserve the exact map margins", () => {
  for (const [x, y, z] of [
    [21, 58, 1],
    [235, 200, -1],
    [20.5, 57.5, 0],
  ] as const) {
    const { at } = scene();
    expect(at(x, y, z)).toBe(
      `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`,
    );
  }
  const { at } = scene();
  for (const [x, y, z] of [
    [20.49, 120, 0],
    [235.5, 120, 0],
    [128, 57.49, 0],
    [128, 200.5, 0],
    [128, 128, 1.001],
    [128, 128, -1.001],
  ] as const)
    expect(at(x, y, z)).toBeUndefined();
});

test("panels and accepted labels reserve space only for the current frame", () => {
  const { layout, at } = scene();
  layout.avoid({ left: 80, top: 100, right: 96, bottom: 120 });
  expect(at(119, 108)).toBeUndefined();
  expect(at(120, 108)).toBeDefined();
  expect(at(159, 108)).toBeUndefined();
  expect(at(160, 108)).toBeDefined();
  expect(at(120, 137)).toBeUndefined();
  expect(at(120, 138)).toBeDefined();
  expect(at(120, 79)).toBeUndefined();
  expect(at(120, 78)).toBeDefined();
  layout.begin(256, 256, []);
  expect(at(120, 108)).toBeDefined();
  expect(at(81, 108)).toBeUndefined();
  expect(at(80, 108)).toBeDefined();
  layout.begin(256, 256, []);
  expect(at(88, 108)).toBeDefined();
  layout.begin(512, 360, []);
  expect(at(128, 128)).toBe("translate(256px,180px) translate(-50%,-50%)");
});
