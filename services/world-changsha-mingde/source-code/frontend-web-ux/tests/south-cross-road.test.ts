import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { coveredWalk } from "../src/covered-walk";
import { laterBend, revisedGround } from "../src/edition";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { allowed, surface } from "../src/navigation";
import { clear } from "../src/path";
import { line } from "../src/site";
import { southCrossFloor } from "../src/south-cross-road";

const materials = Object.fromEntries(
  [
    "asphalt",
    "brick",
    "flagstone",
    "grass",
    "lantern",
    "path",
    "paving",
    "plain",
    "plaza",
    "roof",
    "shadow",
    "stone",
  ].map((name) => [name, new MeshBasicMaterial({ name })]),
);
const library = { materials } as unknown as Library;
const [west, crossing, east] = line(470178153);
const center = (x: number) => {
  const [a, b] = x < crossing![0] ? [west!, crossing!] : [crossing!, east!];
  return a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
};

function rectangles(builder: Builder, material: string, tint?: number) {
  return [...builder.items.values()]
    .filter(({ mat, shape }) => mat.name === material && shape === "block")
    .flatMap(({ matrices, colors }) =>
      matrices.filter((_, i) => tint === undefined || tint === colors[i]!.getHex()),
    )
    .map((matrix) => {
      const inverse = matrix.clone().invert();
      return {
        top: new Vector3(0, 0.5, 0).applyMatrix4(matrix).y,
        includes(x: number, z: number) {
          const p = new Vector3(x, 0, z).applyMatrix4(inverse);
          return Math.abs(p.x) <= 0.50000001 && Math.abs(p.z) <= 0.50000001;
        },
      };
    });
}

test("the current road finish is limited to the two approaches and the crossing", () => {
  for (const low of [true, false]) {
    const b = new Builder(library, low);
    grounds(b);
    coveredWalk(b);
    const road = rectangles(b, "asphalt", 0x767675);
    const oldRoad = rectangles(b, "asphalt", 0x888888);
    const white = rectangles(b, "plain", 0xeae5d7);
    const yellow = rectangles(b, "plain", 0xb78a33);
    expect(road).toHaveLength(laterBend ? 3 : 0);
    expect(white).toHaveLength(laterBend ? 6 : 0);
    expect(yellow).toHaveLength(laterBend ? 4 : 0);
    for (const x of [46, 70, 134]) {
      expect(oldRoad.some((part) => part.includes(x, center(x)))).toBeTrue();
      expect(road.some((part) => part.includes(x, center(x)))).toBeFalse();
    }
    if (!laterBend) continue;

    const oldGallery = rectangles(b, "flagstone");
    for (const x of [47.05, 50, 55.9, 56, 58, 60, 60.1, 67, 68.95]) {
      const z = center(x);
      const underRoof = Math.abs(x - 58) < 4.17 / 2;
      expect(
        Math.max(...road.filter((part) => part.includes(x, z)).map((part) => part.top)),
      ).toBeCloseTo(underRoof ? 0.13 : 0.078, 8);
      expect(oldRoad.some((part) => part.includes(x, z))).toBeFalse();
      for (const side of [-1, 1]) {
        expect(road.some((part) => part.includes(x, z + side * 3.74))).toBeTrue();
        expect(road.some((part) => part.includes(x, z + side * 3.76))).toBeFalse();
        expect(white.find((part) => part.includes(x, z + side * 3.42))?.top).toBeCloseTo(
          underRoof ? 0.134 : 0.082,
          8,
        );
        expect(yellow.some((part) => part.includes(x, z + side * 3.86))).toBe(!underRoof);
        expect(yellow.some((part) => part.includes(x, z + side * 3.75))).toBeFalse();
      }
    }
    expect(oldGallery.some((part) => part.includes(58, center(58)))).toBeFalse();
    for (const z of [28.8, 36.5])
      expect(oldGallery.find((part) => part.includes(58, z))?.top).toBeCloseTo(0.13, 8);
  }
});

test("the original road width, walk height and gallery access stay traversable", () => {
  for (const offset of [-3.6, 0, 3.6]) {
    const west = [46, center(46) + offset] as const;
    const east = [70, center(70) + offset] as const;
    expect(clear(west, east)).toBeTrue();
    expect(clear(east, west)).toBeTrue();
    expect(surface(50, center(50) + offset)).toBeCloseTo(0.095, 8);
    expect(surface(58, center(58) + offset)).toBeCloseTo(0.13, 8);
    expect(surface(66, center(66) + offset)).toBeCloseTo(0.095, 8);
  }
  expect(clear([58, 27], [58, 38])).toBeTrue();
  expect(clear([58, 38], [58, 27])).toBeTrue();
  for (const x of [56.3, 59.7]) expect(allowed(x, 37.7)).toBeFalse();
});

test("only the current south walk uses grey stone across both runs at the crossing", () => {
  const { x, width, north, south, top } = southCrossFloor;
  for (const low of [true, false]) {
    const b = new Builder(library, low);
    coveredWalk(b);
    const grey = rectangles(b, "flagstone", 0xb9bcc5);
    expect(grey).toHaveLength(revisedGround ? 2 : 0);
    if (!revisedGround) {
      const historic = rectangles(b, "flagstone", 0xc5b8a4);
      for (const z of [25, 51.1, 60.5, 66])
        expect(historic.find((slab) => slab.includes(x, z))?.top).toBeCloseTo(top, 8);
      continue;
    }

    for (const [from, to] of [
      [19.5, north],
      [south, 73.6],
    ] as const) {
      const slab = grey.find((part) => part.includes(x, (from + to) / 2));
      expect(slab?.top).toBeCloseTo(top, 8);
      for (const offset of [-width / 2, 0, width / 2]) {
        expect(slab?.includes(x + offset, from)).toBeTrue();
        expect(slab?.includes(x + offset, to)).toBeTrue();
      }
      expect(slab?.includes(x, from - 0.001)).toBeFalse();
      expect(slab?.includes(x, to + 0.001)).toBeFalse();
    }
  }
});
