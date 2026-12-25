import { portalMass, portalFoot, westRoof } from "./annex-portal";
import { beforeStand, earlyBend, laterBend, originalPlan } from "./edition";
import { pitchSurface } from "./field-plan";
import { gap, type Point } from "./site";
import { track, offset, type Frame } from "./fixtures";

// Only visible envelope, as seen in the oblique and successive overhead
// views. Only the exposed west recess has new ground-level evidence.
// The rest of the clear ground storey remains an interpretation.
// Geometry, collision and the white model share these same world coordinates.
export const westBack = -60.28,
  endBay = 68.47;
export const base = 4.18;
export const wings = [
  { frame: [-128.81, 32.33, -0.374], w: 14.28, d: 11.66, height: westRoof, bays: 4 },
  { frame: [-115.53, 35.74, -0.283], w: 14.67, d: 13.91, height: 10.54, bays: 5 },
  { frame: [-101.06, 38.41, -0.134], w: 16.79, d: 20.12, height: 10.54, bays: 6 },
] as const;
type Box = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo: number,
  yaw: number,
) => void;
// Centreline of the public passage. Reserve a clear opening around both
// segments of the diagonal and the turn back towards the gym.
const passage: readonly Point[] = [
  [-86, 56],
  [-99, 46],
  [-115, 33],
  [-89, 33],
  [-88, 55],
];
export function supports(put: Box) {
  if (!laterBend) return;
  for (const { frame, w, d, bays } of wings) {
    for (const k of [-1, 1])
      for (let i = 0; i <= bays; i += 2) {
        // The corner overhang and the tower facade replace the two loose piers.
        if (frame === wings[0].frame && k === -1 && i < bays) continue;
        const [x, z] = offset(frame, (i / bays - 0.5) * (w - 1.08), k * (d / 2 - 0.72));
        if (passage.some((p, j) => j > 0 && gap(x, z, passage[j - 1]!, p) < 1.53)) continue;
        put(x, z, 0.56, 0.54, base + 0.18, pitchSurface(x, z) ?? 0, frame[2]);
      }
  }
}
export function southVolumes(put: Box, latest: Box = put) {
  if (originalPlan || beforeStand) return;
  const block = (frame: Frame, w: number, d: number, h: number, start: number) => {
    put(frame[0], frame[1], w, d, h, start, frame[2]);
  };
  const rear = (u: number, v: number, w: number, d: number, h: number, start: number) => {
    const [x, z] = offset(track, u, v);
    put(x, z, w, d, h, start, track[2]);
  };
  rear(westBack, 0, 1.31, 151.1, 10.67, -3);
  for (const side of [-1, 1]) rear(-55.09, side * endBay, 11.64, 13.98, 15.11, 3.41);
  if (earlyBend) return;
  for (const { frame, w, d, height } of wings.slice(1))
    block(frame, w + 0.54, d + 0.54, height + 0.61, base);
  const frame = wings[0].frame;
  for (const [a, b, l, r, lo, hi] of portalMass) {
    const [x, z] = offset(frame, (a + b) / 2, (l + r) / 2);
    put(
      x,
      z,
      b - a + 0.45,
      r - l + 0.45,
      hi + (hi === westRoof ? 0.61 : 0.355),
      lo - 0.042,
      frame[2],
    );
  }
  for (const [a, b, l, r, lo, hi] of portalFoot) {
    const [x, z] = offset(frame, (a + b) / 2, (l + r) / 2);
    latest(x, z, b - a + 0.18, r - l + 0.34, hi, lo, frame[2]);
  }
  supports(put);
}
