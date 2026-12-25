// Local fit of the visible exercise group in the December 2012 film, in
// campus metres. The view fixes its proportions, not the survey position.
export const equipment = {
  pivot: [-134.56, 28.03],
  seat: 0.89,
  height: 2.39,
  beds: [
    [-131.38, 28.26, 1.01],
    [-133.36, 31.92, 0.89],
  ],
  high: [
    [-132.55, 28.17, 2.29],
    [-133.015, 30.11, 2.74],
    [-134.98, 30.55, 2.07],
  ],
  ends: [-136.35, -138.6],
  rails: [29.43, 30.03],
  railTop: 1.54,
} as const;
export const deckSteps = [0, 1, 2].map((i) => ({
  x: -134.2,
  z: 30.2,
  w: 10.68 - i * 0.72,
  d: 7.36 - i * 0.6,
  top: 0.095 + (i + 1) * 0.14,
}));
export const deckLevel = deckSteps[2]!.top;

export function stepSurface(x: number, z: number) {
  for (let i = deckSteps.length - 1; i >= 0; i--) {
    const s = deckSteps[i]!;
    if (Math.abs(x - s.x) <= s.w / 2 && Math.abs(z - s.z) <= s.d / 2) return s.top;
  }
}

type Solid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
  yaw?: number,
) => void;
export function deckSolids(put: Solid) {
  const {
    pivot: [x, z],
    seat,
    height,
    beds,
    high,
    ends,
    rails,
    railTop,
  } = equipment;
  for (const [u, v, r] of beds) {
    for (let i = 0; i < 4; i++)
      put(u, v, 2 * r, r * 0.76, deckLevel + 0.31, deckLevel, (i * Math.PI) / 4);
    put(u, v, 0.32, 0.32, deckLevel + 4.12, deckLevel);
  }
  put(x, z, 0.21, 0.21, deckLevel + height, deckLevel);
  for (const k of [-1, 1]) {
    put(x + k * seat, z, 0.62, 0.46, deckLevel + 1.26, deckLevel + 0.37);
    put(x + k * 0.444, z, 0.152, 0.127, deckLevel + 1.91, deckLevel + 0.43);
    put(x + k * 0.3, z, 0.307, 0.146, deckLevel + height, deckLevel + 1.86);
  }
  put(x, z, 0.84, 0.436, deckLevel + 0.62, deckLevel + 0.5);
  for (const [i, [a, b, h]] of high.entries()) {
    put(a, b, 0.122, 0.122, deckLevel + h, deckLevel);
    if (!i) continue;
    const [u, v, t] = high[i - 1]!;
    const y = deckLevel + Math.min(h, t) - 0.108;
    put(
      (a + u) / 2,
      (b + v) / 2,
      Math.hypot(a - u, b - v),
      0.044,
      y + 0.022,
      y - 0.022,
      -Math.atan2(b - v, a - u),
    );
  }
  for (const v of rails) {
    for (const u of ends) put(u, v, 0.115, 0.115, deckLevel + railTop + 0.07, deckLevel);
    put(
      (ends[0] + ends[1]) / 2,
      v,
      ends[0] - ends[1],
      0.063,
      deckLevel + railTop + 0.032,
      deckLevel + railTop - 0.032,
    );
  }
}
