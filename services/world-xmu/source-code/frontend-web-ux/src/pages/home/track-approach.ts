// Dataset 321, V1 22.833 s (across) and V2 817.976 s (along).
// Only the order, visible faces and staggered ends are photographic.
// Widths, grades, stationing and heights below are local game estimates.
export const trackSteps = {
  top: 14.26,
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

// Way 479151598 ends at (1310, -514), u = -43.14 at game height 21.41.
// Leave a fine cell's diagonal before cutting into the extension.
export const descentStart = -42.4;
const crest = 21.41,
  drain = -8.2;

export function approachMix(u: number, v: number) {
  if (u <= descentStart || u >= 10 || v <= 246 || v >= 329) return 0;
  // The left-hand footing comes within 8.69 m of the game centreline.
  const offset = v - apartmentLane(u);
  const lane = ease(-u / 4) * ease((offset + 7.9) / 2.8) * ease((9.25 - offset) / 4.15);
  const edge =
    ease((v - 246) / 22) * ease((329 - v) / 20) * ease((u + 26) / 17) * ease((10 - u) / 2);
  return Math.max(lane, edge);
}

// Integrated unit slope, with a linear change of grade over the blend.
function run(d: number, blend: number) {
  return d <= 0 ? 0 : d < blend ? (d * d) / (2 * blend) : d - blend / 2;
}

export function approachGrade(u: number, v: number, ground: number) {
  const { top, rise } = trackSteps;
  const foot = top - 3 * rise;
  // Descend at the bend, then ease onto the long run to the drain. The
  // grade changes over 1.5 m at the crest, 8 m around the 10 m mark and
  // 4 m at the bottom. Balance the two runs to meet the same flat street.
  const length = drain - descentStart;
  const d = Math.max(0, drain - u);
  const upper = 0.36;
  const lower = (crest - (foot - 0.05) - upper * (10 - 1.5 / 2)) / (length - 10 - 4 / 2);
  const ramp =
    lower * run(d, 4) +
    (upper - lower) * run(d - (length - 14), 8) -
    upper * run(d - (length - 1.5), 1.5);
  // Fade just the incoming crossfall. Fading the entire ramp instead
  // would concentrate the drop into a short pitch below the bend.
  const camber = (ground - crest) * (1 - ease((u - descentStart) / 12));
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
  const curb = 0.05 * (1 - ease((u - 1.36) / 0.98));
  const y = foot - curb + ramp + camber + rise * hidden * ease((u + 23) / 14);
  // Let the real walk decks carry each tread. The soil meets the
  // playing surface only beyond the last riser.
  return y + (top - y) * ease((u - 5.45) / 1.9);
}
