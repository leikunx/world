import type { Point } from "./places";

// The collision grid is half-metre data in 384 × 336 m tiles. Render
// districts are square. Keep both calculations shared with the build.
export const width = 3072,
  height = 2688;
export const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
export const col = (x: number) => clamp(Math.round(width / 2 + x * 2), width - 1);
export const row = (z: number) => clamp(Math.round(height / 2 + z * 2), height - 1);
export function walkTile(x: number, z: number) {
  return Math.floor(col(x) / 768) * 4 + Math.floor(row(z) / 672);
}
export const walkFile = (id: number) => "walk-" + (id >> 2) + (id % 4) + ".bin";
export const navFile = (id: number) => "nav-" + (id >> 2) + (id % 4) + ".bin";
export const districts = Array.from({ length: 16 }, (_, i) => ({
  key: "" + (i >> 2) + (i % 4),
  x: ((i >> 2) - 1.5) * 384,
  z: ((i % 4) - 1.5) * 384,
}));
export function proximity(p: Point, cell: Point, r: number) {
  return Math.hypot(
    Math.max(0, Math.abs(p.x - cell.x) - r),
    Math.max(0, Math.abs(p.z - cell.z) - r),
  );
}
export function arrivalModels(at: Point) {
  const names: string[] = [];
  for (const d of districts) {
    if (proximity(at, d, 192) < 35)
      names.push("block-" + d.key + ".bin", "ground-" + d.key + ".bin");
  }
  return names;
}
