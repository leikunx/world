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

export function approachMix(u: number, v: number) {
  if (u <= -78 || u >= 10 || v <= 246 || v >= 329) return 0;
  const lane =
    u < 0
      ? ease((u + 78) / 10) * ease(-u / 4) * ease((9.25 - Math.abs(v - apartmentLane(u))) / 4.15)
      : 0;
  const edge =
    ease((v - 246) / 22) * ease((329 - v) / 20) * ease((u + 26) / 17) * ease((10 - u) / 2);
  return Math.max(lane, edge);
}

export function approachGrade(u: number, v: number) {
  const { top, rise } = trackSteps;
  const foot = top - 3 * rise;
  // Ease the long descent into a flat junction. Integrate the slope so
  // neither end of the drive introduces a lip at the drain or the crest.
  const d = Math.min(65, Math.max(0, -8.2 - u));
  const ramp = d < 5 ? (d * d) / 10 : d - 2.5 - Math.max(0, d - 18) ** 2 / 94;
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
  const y = foot - curb + (8.2 / 39) * ramp + rise * hidden * ease((u + 23) / 14);
  // Let the real walk decks carry each tread. The soil meets the
  // playing surface only beyond the last riser.
  return y + (top - y) * ease((u - 5.45) / 1.9);
}
