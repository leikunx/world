import { expect, test } from "bun:test";
import { MathUtils, Vector3 } from "three";
import { map } from "../src/pages/home/geography";
import { gridHeight, terrainHeight } from "../src/pages/home/relief";
import { sportsLocal, sportsPoint } from "../src/pages/home/sports-coordinates";

const height = (u: number, v: number) => terrainHeight(...sportsPoint(u, v));

function p95(values: number[]) {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * 0.95)]!;
}

// The screenshot crosses both strips of the same fine terrain mesh. These
// are physical slopes, before shading and independently of the curb overlay.
for (const [name, left, right, normalLimit] of [
  ["crest", 0.5, 3.5, 12],
  ["upper bank", 3.5, 8, 16],
] as const) {
  test(`the photographed ${name} keeps its grade without repeated transverse folds`, () => {
    const grade: number[] = [];
    const roughness: number[] = [];
    let normalPeak = 0;
    const before = new Vector3(),
      after = new Vector3();
    for (let u = left; u <= right; u += 0.25) {
      for (let v = 193; v <= 220; v += 0.25) {
        const middle = height(u, v);
        const lower = height(u, v - 0.5);
        const upper = height(u, v + 0.5);
        grade.push(Math.abs(upper - lower));
        roughness.push(Math.abs(upper + lower - 2 * middle));
        const prev = height(u, v - 0.25);
        const next = height(u, v + 0.25);
        before.set(4 * (prev - height(u + 0.25, v - 0.25)), 1, 4 * (prev - middle));
        after.set(4 * (middle - height(u + 0.25, v)), 1, 4 * (middle - next));
        normalPeak = Math.max(normalPeak, MathUtils.radToDeg(before.angleTo(after)));
      }
    }
    // The previous crest measured 0.506 m/m at P95 and 75.7° at the peak.
    expect(p95(grade)).toBeLessThan(0.085);
    expect(p95(roughness)).toBeLessThan(0.04);
    expect(grade.at(-1)).toBeLessThan(0.13);
    expect(normalPeak).toBeLessThan(normalLimit);
  });
}

test("the crest correction leaves the mapped drive centre, sports terrace and residential crossing supported", () => {
  const [, , , [a, b]] = map.roads.find(([id]) => id === 479151597)!;
  const [startU, startV] = sportsLocal(...a!);
  const [endU, endV] = sportsLocal(...b!);
  for (let i = 0; i <= 300; i++) {
    const t = i / 300;
    const u = MathUtils.lerp(startU, endU, t);
    const v = MathUtils.lerp(startV, endV, t);
    const centre = sportsPoint(u, v);
    expect(terrainHeight(...centre)).toBeCloseTo(gridHeight(...centre), 8);
    for (const offset of [-1.5, 1.5]) {
      const p = sportsPoint(u + offset, v);
      expect(Math.abs(terrainHeight(...p) - gridHeight(...p))).toBeLessThan(0.012);
    }
  }
  for (let v = 175; v <= 178; v += 0.25) {
    for (let u = 0; u <= 12; u += 0.5) {
      const p = sportsPoint(u, v);
      expect(terrainHeight(...p)).toBeCloseTo(gridHeight(...p), 8);
    }
  }
  for (let v = 193; v <= 220; v++) {
    const toe = sportsPoint(12, v);
    expect(terrainHeight(...toe)).toBeCloseTo(gridHeight(...toe), 8);
  }
});
