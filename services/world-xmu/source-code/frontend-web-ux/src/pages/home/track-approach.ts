import { diningJunction, diningLocal, diningRoad } from "./haiyun-dining-plan";
import { sportsLocal, sportsPoint } from "./sports-coordinates";

// Dataset 321, V1 22.833 s (across) and V2 817.976 s (along).
// Only the order, visible faces and staggered ends are photographic.
// Widths, grades, stationing and heights below are local game estimates.
export const trackSteps = {
  rise: 0.22,
  run: 0.68,
  toe: 4.05,
  end: 7.46,
  bands: [
    [268, 274, 1],
    [274, 281, 2],
    [281, 299, 3],
    [299, 303, 2],
    [303, 309, 1],
  ] as const,
};

// The exported streets stop at x=1310. Continue the two lines to their
// shared OSM node at (1341, -540.1), in the track's local frame.
export const apartmentLane = (u: number) =>
  u < -46.04 ? 287.76 + 0.234 * (u + 46.04) : 290.4 + 0.061 * Math.min(0, u + 2.69);

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// Way 479151598. Project on the actual street normal, then turn onto
// the continuation between the planted walls. The short approach from
// the signed door meets a flat turning area on the road.

export const descentStart = -146;
const bend = sportsLocal(1307.8, -512.1);
const distanceToBend = Math.hypot(1307.8 - diningJunction.x, -512.1 - diningJunction.z);
const [startU, startV] = sportsLocal(diningJunction.x, diningJunction.z);
const dx = (bend[0] - startU) / distanceToBend,
  dz = (bend[1] - startV) / distanceToBend;
const turn = Math.hypot(1, 0.061);
const drain = -8.2;
const length = distanceToBend + (drain - bend[0]) * turn;

export function approachMix(u: number, v: number) {
  if (u <= descentStart || u >= 10 || v <= 246 || v >= 329) return 0;
  const offset = v - apartmentLane(u);
  const open = ease((u + 31) / 9);
  // Keep the left shoulder clear of No. 9, including the diagonal of
  // the last half-metre triangle. Open out beyond the building corner.
  const left = 2.4 + 10 * open;
  const right = 4.15 + 6 * open;
  const width = 5.6 - 0.5 * ease((u + 49) / 8);
  const lane =
    ease((u + 129) / 18) *
    ease(-u / 4) *
    ease((offset + width + left) / left) *
    ease((width + right - offset) / right);
  const edge =
    ease((v - 246) / 22) * ease((329 - v) / 20) * ease((u + 26) / 17) * ease((10 - u) / 2);
  if (u > -72) return Math.max(lane, edge);
  const [across, out] = diningLocal(...sportsPoint(u, v));
  const apron =
    ease((13 - Math.abs(across)) / 5) * ease((out - 9) / 3) * ease((diningRoad - out) / 4);
  const foundation =
    ease((23 - Math.abs(across)) / 4) * ease((18 - out) / 5) * ease((out + 17) / 4);
  return Math.max(lane, apron, foundation);
}

// Integrated unit slope, with a linear change of grade over the blend.
function run(d: number, blend: number) {
  return d <= 0 ? 0 : d < blend ? (d * d) / (2 * blend) : d - blend / 2;
}

export function approachGrade(u: number, v: number, top: number, crest: number) {
  const { rise } = trackSteps;
  const foot = top - 3 * rise;
  const a = (u - bend[0]) * dx + (v - bend[1]) * dz;
  const b = (u - bend[0] + (v - bend[1]) * 0.061) / turn;
  const station = distanceToBend + a + (b - a) * ease((u - bend[0] + 4) / 8);
  // Use the two existing slabs as end conditions. Spend the same grade
  // on the entrance paving and on the drive, with eased ends at the
  // turning apron and the drain. No independent level at the bend.
  const apronLength = diningRoad - 6 - 17;
  const blend = 4;
  const turnPad = 7.5;
  const total = length - turnPad - blend + apronLength - 2;
  const slope = (crest - foot) / total;
  const remaining = length - station;
  let ramp = slope * (run(remaining, blend) - run(turnPad - station + blend, blend));
  if (u < -72) {
    const [, out] = diningLocal(...sportsPoint(u, v));
    const d = diningRoad - 6 - out;
    const apron = run(d, 2) - run(d - apronLength + 2, 2);
    ramp += ((crest - foot - ramp) * apron) / (apronLength - 2);
  }
  // Along the footway each lower course disappears into the rising
  // paving before the next end. No drop from a short side of a tread.
  const hidden =
    3 -
    ease((v - 268) / 6) -
    ease((v - 274) / 7) -
    ease((v - 281) / 5) +
    ease((v - 294) / 5) +
    ease((v - 299) / 4) +
    ease((v - 303) / 6);
  const crossing = ease((v - 284) / 3) * ease((297 - v) / 3);
  const curb =
    ease((u + 24) / 14) *
    (1 - crossing) *
    0.05 *
    (1 - ease((u - 1.36) / 0.98)) *
    ease((v - 251) / 15) *
    ease((316 - v) / 7);
  const y = foot - curb + ramp + rise * hidden * ease((u + 23) / 14);
  // Let the real walk decks carry each tread. The soil meets the
  // playing surface only beyond the last riser.
  return y + (top - y) * ease((u - 5.45) / 1.9);
}
