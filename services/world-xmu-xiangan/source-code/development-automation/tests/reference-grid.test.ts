import { test, expect } from "bun:test";
import { grid, summary } from "../reference-grid";
test("Xiang'an z19 candidate grid excludes missing scores from passes", () => {
  expect(new Set(grid.map((t) => t.url)).size).toBe(576);
  expect(summary({}, 0.9, grid).missing).toBe(576);
  const scores = { [grid[0].id]: 0.91 };
  expect(summary(scores, 0.9).passed).toBe(1);
  expect(summary(scores, 0.95).passed).toBe(0);
});
import { similarity } from "../similarity";
import { centers, centerTile } from "../centers";
import { expanded } from "../reference-grid";
test("the frozen official map manifest matches all capture cells", async () => {
  const data = await Bun.file(new URL("../../../test/dataset/grid.json", import.meta.url)).json();
  expect(data).toEqual(expanded);
  expect(new Set(data.map((tile) => tile.id)).size).toBe(736);
});
test("z19 covers building center tiles and library anchor", () => {
  expect(centerTile(-85, 65)).toBe("19-435197-251268");
  expect(expanded.length).toBe(736);
  expect(new Set(expanded.map((t) => t.id)).size).toBe(736);
  expect(expanded.filter((t) => centers.has(t.id)).length).toBe(centers.size);
});
test("RGB SSIM is exact for the matching crop and rejects opposite colours", () => {
  const a = new Uint8Array(256 * 256 * 4).fill(255),
    b = new Uint8Array(512 * 512 * 4);
  for (let y = 256; y < 512; y++) b.fill(255, (512 * y + 256) * 4, (512 * y + 512) * 4);
  expect(similarity(a, b, 256, 256, 512)).toBe(1);
  expect(similarity(a, b, 0, 0, 512)).toBeLessThan(0.001);
});

test("default acceptance covers the full campus at each requested threshold", () => {
  for (const threshold of [0.9, 0.95, 0.99]) {
    const scores = Object.fromEntries(expanded.map(({ id }) => [id, 1]));
    scores[expanded[735].id] = threshold - 0.001;
    scores[expanded[734].id] = threshold;
    delete scores[expanded[733].id];
    expect(summary(scores, threshold)).toEqual({ total: 736, passed: 734, failed: 1, missing: 1 });
  }
  for (const invalid of [NaN, Infinity, 0.89, 1.01]) expect(() => summary({}, invalid)).toThrow();
});
