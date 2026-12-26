import { expect, test } from "bun:test";
import { Box3, type Color, MeshLambertMaterial, Vector3 } from "three";
import { classroom } from "../src/architecture";
import { addDiningSolids } from "../src/dining-plan";
import { laterBend } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { airBase, allowed, readSave, initial, move, type Solid } from "../src/navigation";
import { wings } from "../src/site";

const normalized = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
function parts(name: string, low: boolean) {
  const materials = Object.fromEntries(
    [
      "plain",
      "brick",
      "stone",
      "glass",
      "gallery",
      "roof",
      "paving",
      "lantern",
      "shadow",
      "clear",
      "lacquer",
    ].map((name) => [name, new MeshLambertMaterial({ name })]),
  );
  const b = new Builder({ materials } as unknown as Library, low);
  const index = wings.findIndex((w) => w[0] === name);
  classroom(b, wings[index]!, index);
  return [...b.items.values()].flatMap(({ shape, mat, matrices, colors }) =>
    matrices.map((m, i) => ({
      shape,
      finish: mat.name,
      color: colors[i]!,
      center: new Vector3().setFromMatrixPosition(m),
      bounds: normalized.clone().applyMatrix4(m),
    })),
  );
}
for (const low of [true, false]) {
  test(
    "north dorm: eight and seven separate glazed dormers and one eastern window stack, low=" + low,
    () => {
      const model = parts("学生宿舍北楼", low);
      const above = model.filter((p) => p.finish === "glass" && p.center.y > 20.31);
      const westToEast = (sign: number) =>
        above
          .filter((p) => sign * (p.center.z - 48.8) > 0)
          .map((p) => p.center.x)
          .sort((a, b) => a - b);
      const north = westToEast(-1);
      expect(north).toHaveLength(8);
      expect(westToEast(1)).toEqual(north.filter((x) => Math.abs(x - 141.2) > 1));
      for (const p of above) {
        const d = Math.abs(p.center.z - 48.8);
        const tile = 20.73 + (2.3 * (1 - d / 10.855)) / 0.976;
        expect(p.bounds.min.y).toBeGreaterThan(tile);
      }
      const stack = model.filter(
        (p) => p.finish === "glass" && p.center.x > 159.4 && Math.abs(p.center.z - 48.8) < 0.1,
      );
      expect(stack).toHaveLength(5);
      const crown = model.filter((p) => p.shape === "archband" && p.center.x > 159.4);
      expect(crown).toHaveLength(1);
      for (const p of stack) {
        expect(p.center.z).toBeCloseTo(crown[0]!.center.z);
        expect(p.bounds.max.y).toBeLessThan(crown[0]!.bounds.min.y);
      }
      expect(Math.max(...model.map((p) => p.bounds.max.y))).toBeLessThan(23.38);
    },
  );
  test(
    "dining hall: dark north and south roofs flank the recessed terrace and open west frame, low=" +
      low,
    () => {
      const model = parts("膳食堂", low);
      const top = (x: number, z: number) =>
        model
          .filter(({ bounds: b }) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z)
          .sort((a, b) => b.bounds.max.y - a.bounds.max.y)[0]!;
      const terrace = top(40, 111);
      const north = top(40, 94),
        south = top(40, 127);
      const luminance = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
      for (const end of [north, south]) {
        expect(end.finish).toBe("roof");
        expect(end.bounds.max.y).toBeGreaterThan(terrace.bounds.max.y + 1.65);
        expect(luminance(end.color)).toBeLessThan(luminance(terrace.color) * 0.5);
      }
      expect(top(56, 94)).toBe(north);
      expect(top(56, 127)).toBe(south);
      expect(top(56, 111).bounds.max.y).toBeLessThan(terrace.bounds.max.y - 0.25);
      expect(top(56, 111).bounds.max.y).toBeCloseTo(13.53);

      const crossbeams = model.filter(
        ({ bounds }) =>
          bounds.min.y > 15.5 &&
          bounds.min.x < 23 &&
          bounds.max.x > 29 &&
          bounds.max.x < 30 &&
          bounds.min.z > 100.5 &&
          bounds.max.z < 123 &&
          bounds.max.z - bounds.min.z < 0.5,
      );
      expect(crossbeams).toHaveLength(7);
      for (const [i, beam] of crossbeams.entries()) {
        expect(top(26, beam.center.z)).toBe(beam);
        expect(top(34, beam.center.z).bounds.max.y).toBeLessThan(beam.bounds.min.y);
        if (i > 0) {
          const gap = (crossbeams[i - 1]!.center.z + beam.center.z) / 2;
          expect(top(26, gap).bounds.max.y).toBeLessThan(beam.bounds.min.y - 1.5);
        }
      }
      expect(Math.max(...model.map((p) => p.bounds.max.y))).toBeLessThan(16.54);
    },
  );
}
test("a stored low pass clears the highest visible roof pieces but never enters them", () => {
  for (const [x, z, top] of [
    [24.96, 116, 16.54],
    [26, 111.83, 16.54],
    [56, 111, laterBend ? 13.53 : 16.54],
    [159.4, 48.8, 23.38],
    [64.4, 41, 23.38],
  ] as const) {
    const altitude = top - airBase + 0.01;
    expect(allowed(x, z, altitude)).toBe(true);
    expect(allowed(x, z, altitude - 0.02)).toBe(false);
    const state = { ...initial(), x, z, flying: true, altitude };
    expect(readSave(JSON.stringify({ ...state, layout: 6, landscape: 6, v: 1 }))).toEqual(state);
  }
});

test("flight descends to the dining terrace while its parapet remains solid", () => {
  if (!laterBend) return;
  const state = {
    ...initial(),
    x: 40,
    z: 111,
    yaw: Math.PI / 2,
    flying: true,
    altitude: 16.6,
    dusk: true,
    visited: ["gate"],
  };
  expect(readSave(JSON.stringify({ v: 1, layout: 6, landscape: 7, ...state }))).toEqual(state);
  expect(allowed(state.x, state.z, 15.18)).toBeTrue();
  expect(allowed(state.x, state.z, 13.75)).toBeFalse();
  expect(allowed(state.x, state.z, 13.77)).toBeTrue();
  expect(allowed(54.38, 111, 14.22)).toBeFalse();
  expect(allowed(54.38, 111, 14.24)).toBeTrue();
  for (let i = 0; i < 18; i++) move(state, 1 / 60, 0, 0, -1);
  expect(state.altitude).toBeGreaterThanOrEqual(13.88 - airBase - 1e-8);
  expect(state.altitude).toBeLessThan(14.13 - airBase);
  expect(readSave(JSON.stringify({ v: 1, layout: 6, landscape: 8, ...state }))).toEqual(state);
  move(state, 0.1, 1, 0, 0);
  expect(state.x).toBeCloseTo(41.9);
});

test("the comparison edition retains its full pitched roof collision and the eave migration bounds", () => {
  const boxes: Solid[] = [];
  function solid(x: number, z: number, w: number, d: number, hi: number, lo = 0, yaw = 0) {
    const box = {
      x,
      z,
      rx: w / 2 + 0.31,
      rz: d / 2 + 0.31,
      hi,
      lo,
      c: Math.cos(yaw),
      s: Math.sin(yaw),
    };
    boxes.push(box);
    return box;
  }
  const oldRoof = addDiningSolids(solid, false);
  expect(oldRoof).toBe(boxes[1]!);
  expect(oldRoof).toMatchObject({ x: 40, z: 110 });
  expect(oldRoof.hi).toBeCloseTo(16.54);
  expect(oldRoof.lo).toBeCloseTo(12.54);
  expect(oldRoof.rx).toBeCloseTo(18.01);
  expect(oldRoof.rz).toBeCloseTo(23.11);
  boxes.length = 0;
  const migrationRoof = addDiningSolids(solid, true);
  expect(migrationRoof).toEqual(oldRoof);
  expect(boxes).not.toContainEqual(migrationRoof);
});

test("legacy eave flights migrate above or below the roof on all four sides", () => {
  for (const [x, z] of [
    [22.2, 110],
    [57.65, 110],
    [40, 87.2],
    [40, 132.7],
  ] as const) {
    const state = { ...initial(), x, z, flying: true, dusk: true, visited: ["gate"] };
    for (const [altitude, restored] of [
      [14, 16.46],
      [11, 10.58],
    ] as const) {
      const next = readSave(JSON.stringify({ v: 1, layout: 2, ...state, altitude }))!;
      expect(next).toEqual({ ...state, altitude: next.altitude });
      expect(next.altitude).toBeCloseTo(restored);
      expect(allowed(x, z, next.altitude)).toBeTrue();
    }
  }
});
