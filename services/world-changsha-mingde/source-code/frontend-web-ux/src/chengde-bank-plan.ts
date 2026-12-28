import { revisedGround } from "./edition";
import type { Frame } from "./fixtures";

// The white balustrade follows the inner path above the lower surveyed shore.
// Its returns and level are visual estimates from the pavilion-side photographs.
const edge = [
  [116.36, -104.6],
  [116.02, -108.1],
  [115.54, -110.15],
  [113.95, -113.7],
  [113.05, -117.8],
  [112.4, -121.7],
] as const;
export const pavingLevel = 0.267;
export const pathWidth = 1.44;
export const curb = 0.25;
export const capTop = 1.055;
const west = Math.min(...edge.map(([x]) => x)) - pathWidth - 0.08;
const east = Math.max(...edge.map(([x]) => x)) + curb;
const north = Math.min(...edge.map(([, z]) => z)) - pathWidth;
const south = Math.max(...edge.map(([, z]) => z)) + pathWidth;
export const sections = edge.slice(1).map(([x, z], i) => {
  const [a, b] = edge[i]!;
  const yaw = -Math.atan2(z - b, x - a);
  const frame: Frame = [(a + x) / 2, (b + z) / 2, yaw];
  return { frame, length: Math.hypot(x - a, z - b), c: Math.cos(yaw), s: Math.sin(yaw) };
});

export function chengdeBankSurface(x: number, z: number) {
  if (!revisedGround || x < west || x > east || z < north || z > south) return;
  for (const {
    frame: [a, b],
    length,
    c,
    s,
  } of sections) {
    const u = (x - a) * c - (z - b) * s;
    const v = (x - a) * s + (z - b) * c;
    if (Math.abs(u) <= length / 2 + 0.08 && v >= -pathWidth && v <= curb / 2) return pavingLevel;
  }
}

export function chengdeBankSolids(
  solid: (x: number, z: number, w: number, d: number, hi: number, lo: number, yaw: number) => void,
) {
  if (!revisedGround) return;
  for (const {
    frame: [x, z, yaw],
    length,
  } of sections)
    solid(x, z, length + 0.2, curb, pavingLevel + capTop, pavingLevel, yaw);
}
