import { expect, test } from "bun:test";
import { startingGround } from "../../development-automation/starting-ground";
import { grid, gridHeights, unpack } from "../src/pages/home/heightmap";
import { areaMargin, areaWidth } from "../src/pages/home/opening-area";
import { gridHeight, terrainHeight } from "../src/pages/home/relief";
import { sportsEdgeHeight } from "../src/pages/home/sports-edge";
import { sportsPoint } from "../src/pages/home/sports-coordinates";

// buildVicinity overwrites a square of the gate buffer. loadGround later
// replaces its contents in place. Do not pre-warm the sampler on a full grid.
test("the Haiyun verge is independent of the first map or saved area to sample it", () => {
  const full = gridHeights.slice();
  const gate = startingGround();
  const first = unpack(gate.cm, gate.predictor);
  const stride = grid.cols + 1;
  const points = [
    [4.2, 115],
    [4.2, 205],
    [4.25, 208.54],
    [4.4, 220],
    [4.5, 222],
    [-7.5, 222],
    [4.2, 230],
    [4, 245],
    [4.2, 257],
    [4.2, 258],
    [4.25, 284.35],
  ] as const;
  const direct = points.map(([u, v]) => terrainHeight(...sportsPoint(u, v)));
  try {
    for (const [col, row, u, v] of [
      [5, -4, 4, 115],
      [5, -3, 3, 205],
      [6, -3, 6, 295],
      [0, 0, 3, 210],
    ] as const) {
      gridHeights.set(first);
      if (col) {
        const i = (col * areaWidth - areaMargin - grid.x) / grid.step;
        const j = (row * areaWidth - areaMargin - grid.z) / grid.step;
        const size = (areaWidth + 2 * areaMargin) / grid.step;
        for (let r = j; r <= j + size; r++) {
          const k = r * stride + i;
          gridHeights.set(full.subarray(k, k + size + 1), k);
        }
      }
      // Each page has its own sampler. The gate atlas can read the verge
      // while the district is absent, but that value must never survive.
      const sample = (x: number, z: number) => gridHeight(x, z);
      // Both the refined shoulder and ordinary field cells use this same
      // mutable buffer. Undefined means the coarse triangle owns the point.
      const read = (a: number, b: number) => {
        const at = sportsPoint(a, b);
        return sportsEdgeHeight(...at, grid, sample) ?? sample(...at);
      };
      const early = read(u, v);
      gridHeights.set(full);
      if (col) expect(early).toBeCloseTo(terrainHeight(...sportsPoint(u, v)), 8);
      for (const [index, [a, b]] of points.entries()) {
        expect(read(a, b), `area ${col},${row} → ${a},${b}`).toBeCloseTo(direct[index]!, 8);
      }
    }
  } finally {
    gridHeights.set(full);
  }
});
