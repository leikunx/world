import { terrainHeight } from "./relief";
import { sightBounds } from "./slope-camera";

export const taiwanFrame = [-991.8, -353.35, 0.0236] as const;

const [x, z, yaw] = taiwanFrame;
const base = terrainHeight(x, z);
const c = Math.cos(yaw);
const s = Math.sin(yaw);

function porchBox(u: number, y: number, v: number, width: number, height: number, depth: number) {
  return [x + u * c + v * s, base + y, z - u * s + v * c, width, height, depth, yaw] as const;
}

// Model dimensions from the Taiwan facade, including the deeper stone feet
// and the outer trim on the glazed upper portion of the closed doors.
const porch = sightBounds([
  porchBox(0, 6.22, 0.56, 8.75, 12.44, 1.59),
  porchBox(0, 4.47, 1.76, 9.43, 0.56, 3.77),
  porchBox(0, 2.09, 1.5, 3.94, 3.28, 0.34),
  ...[-4.03, 4.03].flatMap((u) => [
    porchBox(u, 2.12, 3.16, 0.51, 4.23, 0.61),
    porchBox(u, 0.66, 3.16, 0.75, 1.88, 0.76),
  ]),
]);

export function taiwanSightAt(east: number, south: number) {
  const dx = east - x;
  const dz = south - z;
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  if (v > 0 && v < 9 && Math.abs(u) < 9) return porch;
}
