import observations from "../../../../data/survey/urban-height.json";
import type { Footprint } from "../site";

export const samples = observations.rows as [number, number, number, number, number[]][];
export const measured = new Map(
  observations.matches.map(
    ([id, record, object, raster]) =>
      [id!, { record: record!, object: object!, raster: raster! }] as const,
  ),
);

export type HeightSource = "双源估算" | "三维估算" | "栅格估算" | "分区估算";
export type Height = { h: number; source: HeightSource; object?: number; raster?: number };
// Each raster pixel can include space between buildings. Conversely, footprint
// heights can be extreme on small or merged polygons. Limit the influence of
// outliers without claiming that the two estimates are independent surveys.
export function estimate(
  objectDm: number,
  rasterDm: number,
  fallback: number,
  lot: number,
  area: number,
): Height {
  const object = objectDm / 10;
  const raster = rasterDm / 10;
  const source: HeightSource =
    object && raster ? "双源估算" : object ? "三维估算" : raster ? "栅格估算" : "分区估算";
  let h = object || raster || fallback;
  if (object && raster) {
    const ratio = object / raster;
    h = ratio < 0.52 || ratio > 1.9 ? Math.sqrt(object * raster) : object * 0.74 + raster * 0.26;
  }
  // At this scale the buildings in the 2019 school panorama can be assigned
  // to a group, but not to a precise surveyed roof. Keep the low service
  // buildings in the same plots and restrict the adjustment to larger slabs.
  if (lot === 1012025282 && area > 730 && (raster > 25 || object > 45))
    h = Math.max(51, Math.min(76, h));
  if (lot === 1012025285) h = Math.min(23, h);
  if (lot === 471129167 || lot === 1012025283) h = Math.min(28, h);
  if (area < 170) h = Math.min(h, 18);
  return {
    h: Math.round(10 * Math.max(4, Math.min(h, 108))) / 10,
    source,
    object: object || undefined,
    raster: raster || undefined,
  };
}
export function squareMetres(p: Footprint) {
  let sum = 0;
  let last = p[p.length - 1]!;
  for (const pt of p) {
    sum += last[0] * pt[1] - last[1] * pt[0];
    last = pt;
  }
  return Math.abs(sum) / 2;
}
