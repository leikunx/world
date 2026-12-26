import type { ResourceParts } from "../../shared/parts";
import type { Point } from "./game";

// Aligned with the 8 m indoor walk index. Each saved position chooses one
// 224 m square, with 48 m of overlap for the first steps and camera.
export const areaWidth = 224;
export const areaMargin = 48;
export const cellWidth = 8;
export const cells = areaWidth / cellWidth;
export type AreaIndex = Record<string, ResourceParts & { restricted?: string }>;

export function areaKey({ x, z }: Point) {
  return Math.floor(x / areaWidth) + "," + Math.floor(z / areaWidth);
}

export function readArea(index: AreaIndex, point: Point) {
  const key = areaKey(point);
  const parts = index[key];
  if (!parts) return;
  const left = Math.floor(point.x / areaWidth) * areaWidth;
  const top = Math.floor(point.z / areaWidth) * areaWidth;
  // Keep feet, car body, camera and ground queries away from the cut edge.
  const inset = areaMargin - 16;
  const masks = new Map<string, string>();
  function covers(p: Point) {
    if (
      p.x < left - inset ||
      p.x >= left + areaWidth + inset ||
      p.z < top - inset ||
      p.z >= top + areaWidth + inset
    )
      return false;
    const id = areaKey(p);
    const block = index[id];
    if (!block) return false;
    if (!block.restricted) return true;
    let mask = masks.get(id);
    if (!mask) masks.set(id, (mask = atob(block.restricted)));
    const u = Math.floor(p.x / cellWidth) - cells * Math.floor(p.x / areaWidth);
    const v = Math.floor(p.z / cellWidth) - cells * Math.floor(p.z / areaWidth);
    const bit = v * cells + u;
    return !(mask.charCodeAt(bit >> 3) & (1 << (bit & 7)));
  }
  if (covers(point)) return { key, parts, covers };
}
export type OpeningArea = NonNullable<ReturnType<typeof readArea>>;
