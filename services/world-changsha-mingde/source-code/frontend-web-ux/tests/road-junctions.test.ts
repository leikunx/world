import { expect, test } from "bun:test";
import { MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { setStreets, streetMap } from "../src/district/extent";
import { streetMap as district } from "../src/district/plan";
import { arcadeRevision, revisedGround } from "../src/edition";
import { offset, southGate } from "../src/fixtures";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { allowed, initial, readSave } from "../src/navigation";
import { clear } from "../src/path";
import { line, type Point } from "../src/site";

const materials = Object.fromEntries(
  ["asphalt", "grass", "path", "paving", "plain", "plaza", "shadow"].map((name) => [
    name,
    new MeshBasicMaterial({ name }),
  ]),
);
const library = { materials } as unknown as Library;

function surfaceTops(low: boolean, finish = "asphalt") {
  const b = new Builder(library, low);
  grounds(b);
  const point = new Vector3();
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const rectangles = [...b.items.values()]
    .filter(({ mat, shape }) => mat.name === finish && shape === "block")
    .flatMap(({ matrices }) =>
      matrices.map((matrix) => ({
        top: point.set(0, 0.5, 0).applyMatrix4(matrix).y,
        inverse: matrix.clone().invert(),
      })),
    );
  return (x: number, z: number) => {
    const tops = rectangles
      .filter(({ inverse }) => {
        point.set(x, 0, z).applyMatrix4(inverse);
        return Math.abs(point.x) <= 0.5 && Math.abs(point.z) <= 0.5;
      })
      .map(({ top }) => top);
    ray.ray.origin.set(x, 1, z);
    for (const mesh of b.root.children) {
      const hit = ray.intersectObject(mesh)[0];
      if (hit) tops.push(hit.point.y);
    }
    return tops;
  };
}

const [northWest, northJunction, northEast] = line(470178142);
const [, westApproach] = line(470178147);
const [branchStart, spurStart, branchEnd] = line(470178201);
const [, spurEnd] = line(470178202);

function along(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

test("the north ring and west approach have a continuous asphalt junction", () => {
  for (const low of [true, false]) {
    const tops = surfaceTops(low);
    for (const end of [northWest!, northEast!, westApproach!]) {
      for (const t of [0, 0.025, 0.09, 0.22, 0.36, 0.63, 0.91]) {
        const heights = tops(...along(northJunction!, end, t));
        expect(Math.max(...heights)).toBeCloseTo(0.078, 7);
        if (revisedGround) expect(heights).toHaveLength(1);
      }
    }
    for (const x of [-7.1, 1.2]) expect(tops(x, -148)).toHaveLength(0);
  }
});

test("a green verge separates the dormitory spur from the ring beyond their junction", () => {
  for (const low of [true, false]) {
    const tops = surfaceTops(low);
    for (const t of [0.2, 0.4, 0.65, 0.85]) {
      expect(Math.max(...tops(...along(branchStart!, branchEnd!, t)))).toBeCloseTo(0.078, 7);
    }
    if (!revisedGround) continue;
    for (const [x, z] of [
      [157.3, 78],
      [155.25, 82],
      [154.15, 84],
    ] as const) {
      expect(Math.max(...tops(x, z))).toBeCloseTo(0.065, 7);
      for (const offset of [1.86, 2.17]) expect(tops(x + offset, z)).toHaveLength(0);
      expect(Math.max(...tops(x + 3.15, z))).toBeCloseTo(0.078, 7);
    }
    expect(Math.max(...tops(159.7, 72.4))).toBeCloseTo(0.078, 7);
  }
});

test("the current south gate apron joins the campus asphalt between both verges", () => {
  const at = (u: number, v: number) => offset(southGate, u, v);
  for (const low of [true, false]) {
    const tops = surfaceTops(low);
    for (const u of [-3.95, 0, 4.6, 7.35]) {
      if (!revisedGround) {
        expect(tops(...at(u, -5.4))).toHaveLength(0);
        continue;
      }
      for (const v of [-5.04, -5.4, -5.69, -6.2, -7.6, -9.32])
        expect(Math.min(...tops(...at(u, v)))).toBeCloseTo(0.07, 7);
      expect(Math.max(...tops(...at(u, -9.32)))).toBeCloseTo(0.078, 7);
    }
    for (const [u, v] of [
      [-4.3, -7],
      [7.6, -5.3],
      [0, -4.9],
    ] as const)
      expect(tops(...at(u, v))).toHaveLength(0);
  }
});

test("the south gate stays open to the dining road and the gym footway", () => {
  const before = streetMap();
  setStreets(district);
  try {
    const ring = line(470178142);
    const bend = ring.at(-1)!;
    const walk = line(470178228);
    const walkHead = walk.at(-1)!;
    for (const [a, b] of [
      [offset(southGate, 0, 5), bend],
      [bend, ring.at(-2)!],
      [bend, walkHead],
      [walkHead, along(walkHead, walk.at(-2)!, 0.28)],
    ] as const) {
      expect(clear(a, b)).toBeTrue();
      expect(clear(b, a)).toBeTrue();
    }
  } finally {
    setStreets(before);
  }
});

test("the gym footway stays paved and walkable through the upper bend between both buildings", () => {
  const [trackEnd, bend, gymCorner, road] = line(470178228);
  const betweenBuildings = along(trackEnd!, bend!, 0.3);
  for (const low of [true, false]) {
    const tops = surfaceTops(low, "path");
    for (const [a, b] of [
      [betweenBuildings, bend!],
      [bend!, gymCorner!],
      [gymCorner!, road!],
    ] as const) {
      for (const t of [0, 0.02, 0.09, 0.22, 0.36, 0.63, 0.91, 0.98, 1]) {
        expect(tops(...along(a, b, t)).some((top) => Math.abs(top - 0.065) < 1e-7)).toBeTrue();
      }
    }
  }
  const upperWalk: Point[] = [betweenBuildings, bend!, [-75, 64], [-47, 66]];
  for (let i = 1; i < upperWalk.length; i++) {
    expect(clear(upperWalk[i - 1]!, upperWalk[i]!)).toBeTrue();
    expect(clear(upperWalk[i]!, upperWalk[i - 1]!)).toBeTrue();
  }
});

test("both junctions retain walking routes, permanent walls and existing saves", () => {
  for (const [a, b] of [
    [westApproach!, northJunction!],
    [northJunction!, [-12, -153.54]],
    [northJunction!, [12, -153.44]],
    [[159, 84], spurEnd!],
    [spurEnd!, spurStart!],
    [spurStart!, branchEnd!],
  ] as const) {
    expect(clear(a, b)).toBeTrue();
    expect(clear(b, a)).toBeTrue();
  }
  expect(clear([151, 83], [139, 83])).toBeFalse();
  for (const [x, z] of [northJunction!, spurEnd!, [157.25, 82]]) {
    for (const altitude of [0, 0.25]) {
      const state = { ...initial(), x, z, altitude, flying: altitude > 0 };
      expect(allowed(x, z, altitude)).toBeTrue();
      expect(
        readSave(JSON.stringify({ ...state, v: 1, layout: 6, landscape: arcadeRevision })),
      ).toEqual(state);
    }
  }
});
