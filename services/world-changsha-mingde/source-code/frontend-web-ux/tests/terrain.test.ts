import { expect, test } from "bun:test";
import { catalog, districtPlaces, landing } from "../src/atlas/catalog";
import { blocks, streetMap } from "../src/district/plan";
import { estimate, measured, samples, squareMetres } from "../src/district/heights";
import { groundHeight, heightDifference, incline } from "../src/terrain";
import { boundary, inside } from "../src/site";
import data from "../../../data/survey/campus-levels.json";

test("the campus datum follows 42 open-ground samples and reversible point-to-point slopes", () => {
  expect(data.points).toHaveLength(42);
  let error = 0;
  for (const [x, z, y] of data.points) {
    expect(inside(x!, z!, boundary)).toBe(true);
    error += (groundHeight(x!, z!) - y!) ** 2;
  }
  expect(Math.sqrt(error / data.points.length)).toBeLessThan(2);
  const a = catalog[0]!.place;
  expect(groundHeight(a.x, a.z)).toBeCloseTo(73.0, 1);
  for (const { place: b } of catalog) {
    const forward = heightDifference(a.x, a.z, b.x, b.z);
    const back = heightDifference(b.x, b.z, a.x, a.z);
    expect(forward.grade).toBeCloseTo(-back.grade, 8);
    expect(forward.rise).toBeCloseTo(-back.rise, 8);
    expect(Math.abs(forward.grade)).toBeLessThanOrEqual(
      100 * Math.hypot(incline.x, incline.z) + 1e-7,
    );
    expect(groundHeight(b.x, b.z)).toBeGreaterThan(65);
    expect(groundHeight(b.x, b.z)).toBeLessThan(78);
  }
  expect(heightDifference(a.x, a.z, a.x, a.z)).toEqual({ run: 0, rise: 0, grade: 0 });
});

test("regional massing preserves measured matches, mapped footprints, source flags, and access", () => {
  const mapped = blocks.filter((b) => b.mapped);
  expect(samples).toHaveLength(853);
  expect(measured.size).toBe(75);
  expect(mapped.length).toBe(samples.length + measured.size);
  expect(new Set(samples.map(([id]) => id)).size).toBe(samples.length);
  for (const b of mapped) {
    expect(b.h).toBeGreaterThanOrEqual(4);
    expect(b.h).toBeLessThanOrEqual(108);
    expect(squareMetres(b.ring)).toBeGreaterThan(0);
    expect(b.source).toBe(
      b.object && b.raster
        ? "双源估算"
        : b.object
          ? "三维估算"
          : b.raster
            ? "栅格估算"
            : "分区估算",
    );
    expect(inside(b.x, b.z, boundary)).toBe(false);
  }
  for (const d of districtPlaces)
    for (let i = 0; i < 3; i++) {
      const p = landing(d, i);
      expect(streetMap.clear(p.x, p.z, 0), d.place.name + " " + i).toBe(true);
    }
  expect(estimate(0, 240, 0, 0, 400).h).toBe(24);
  expect(estimate(0, 0, 15, 0, 400).h).toBe(15);
  expect(estimate(100, 100, 0, 0, 400).h).toBe(10);
  expect(estimate(960, 240, 0, 0, 400).h).toBe(48);
});
