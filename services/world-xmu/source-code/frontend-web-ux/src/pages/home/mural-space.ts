import { tunnelFloor, tunnelYaw } from "./relief";
import type { Mural } from "./mural-catalog";

export const boreLength = Math.hypot(1003.8, 69.4);
export const muralY = 1.264;
const c = Math.cos(tunnelYaw);
const s = Math.sin(tunnelYaw);

// Axis from Furong Dining Hall to Haiyun, with positive offset to the right.
export function borePoint(station: number, right: number, height: number) {
  return [
    -198.4 + station * c + right * s,
    tunnelFloor + height,
    -116.9 - station * s + right * c,
  ] as const;
}

export function boreStation(x: number, z: number) {
  return (x + 198.4) * c - (z + 116.9) * s;
}

// Match the chords in source-code/blender/tunnel.py, even at cropped rows.
// The shell springs at 1.24 m. Flat billboards intersect the top metre of it.
export const spring = 1.24;
export const ribHeight = (rib: number) => spring + 3.47 * Math.sin((Math.PI * rib) / 48);
const ribRadius = (rib: number) => 4 * Math.cos((Math.PI * rib) / 48);
export function boreRadius(y: number) {
  if (y <= spring) return 4;
  const n = Math.min(23, Math.floor((Math.asin((y - spring) / 3.47) * 48) / Math.PI));
  const t = (y - ribHeight(n)) / (ribHeight(n + 1) - ribHeight(n));
  return ribRadius(n) + (ribRadius(n + 1) - ribRadius(n)) * t;
}

export function wallPoint(art: Pick<Mural, "station" | "side" | "width">, u: number, y: number) {
  // Looking at the right-hand wall, screen right points back towards the canteen.
  return borePoint(
    art.station + (0.5 - u) * art.side * art.width,
    art.side * (boreRadius(y) - 0.013),
    y,
  );
}
