import { portalMass, portalFoot, portalInfill } from "./annex-portal";
import {
  annexReturns,
  base,
  portalGuardHeight,
  portalGuardWidth,
  portalStairGuard,
  portalSteps,
  stairLeft,
  stairRight,
  trackWallDepth,
  westRoof,
  wings,
} from "./annex-plan";
import { beforeStand, earlyBend, laterBend, originalPlan } from "./edition";
import { pitchSurface, pitchY } from "./field-plan";
import { gap, type Point } from "./site";
import { track, offset, type Frame } from "./fixtures";

export { base, wings } from "./annex-plan";
export const westBack = -60.28,
  endBay = 68.47;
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
  // The track-facing walls now carry this side of each wing.
  for (const { frame, w, d, bays } of wings) {
    for (let i = 0; i <= bays; i += 2) {
      const [x, z] = offset(frame, (i / bays - 0.5) * (w - 1.08), d / 2 - 0.72);
      if (passage.some((p, j) => j > 0 && gap(x, z, passage[j - 1]!, p) < 1.53)) continue;
      put(x, z, 0.56, 0.54, base + 0.18, pitchSurface(x, z) ?? 0, frame[2]);
    }
  }
}

export function southVolumes(put: Box, latest: Box = put, annex: Box = latest) {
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
  for (const { frame, w, d } of wings.slice(1)) {
    const [x, z] = offset(frame, 0, (trackWallDepth - d) / 2);
    annex(x, z, w, trackWallDepth, base, pitchY - 0.12, frame[2]);
  }
  for (const [[x, z], [u, v]] of annexReturns)
    annex(
      (x + u) / 2,
      (z + v) / 2,
      Math.hypot(u - x, v - z),
      trackWallDepth,
      base,
      pitchY - 0.12,
      -Math.atan2(v - z, u - x),
    );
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
  for (const [a, b, l, r, lo, hi] of portalInfill) {
    const [x, z] = offset(frame, (a + b) / 2, (l + r) / 2);
    annex(x, z, b - a, r - l, hi, lo, frame[2]);
  }
  supports(put);
}

export function southSteps(put: Box) {
  if (!laterBend) return;
  const { frame } = wings[0];
  for (const { from, to, rise } of portalSteps) {
    const [x, z] = offset(frame, (from + to) / 2, (stairLeft + stairRight) / 2);
    put(x, z, to - from, stairRight - stairLeft, pitchY + rise, pitchY - 0.03, frame[2]);
  }
}

export function annexStairGuardSolids(put: Box) {
  if (!laterBend) return;
  const { frame } = wings[0];
  const [[start, , v], , [landing, y], [, , end]] = portalStairGuard(pitchY);
  // Leave the crossing at the stair nose clear. Capsule padding reaches the first post.
  const first = start + 0.15;
  for (const { from, to, rise } of portalSteps) {
    const a = Math.max(from, first);
    const b = Math.min(to, landing);
    const [x, z] = offset(frame, (a + b) / 2, v);
    const bottom = pitchY + rise - 0.01;
    put(x, z, b - a, portalGuardWidth, bottom + portalGuardHeight, bottom, frame[2]);
  }
  const [x, z] = offset(frame, landing, (v + end) / 2);
  put(x, z, portalGuardWidth, v - end, y - 0.01 + portalGuardHeight, y - 0.01, frame[2]);
}
