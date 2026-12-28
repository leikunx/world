// West of the four plaques, on the east-west axis of the middle wing.
// b38cb0528a05 establishes eight visible risers. 415fd2f5f3ec locates
// the left bypass, rail, cabinet and statue. Metres and return flight
// are estimates. The passage on the far side is not surveyed.
export const clockGallery = {
  front: 78.62,
  back: 67.94,
  count: 8,
  rise: 0.145,
  run: 0.34,
  bottom: 0.095,
  axis: -34,
  width: 7.34,
  ceiling: 4.59,
  wallX: 71.28,
  wallZ: -34.88,
  wallWidth: 5.05,
  bronzeX: 73.37,
  bronzeZ: -34.24,
} as const;

const g = clockGallery;
export const eastLip = g.front - g.count * g.run;
export const westLip = g.back + g.count * g.run;
export const galleryLevel = g.bottom + g.rise * g.count;

// Both flights are explicit steps, not ramps. Each box fills to the
// street below, so oblique views do not see through a riser.
export const gallerySteps = [1, -1].flatMap((sign) =>
  Array.from({ length: g.count }, (_, i) => ({
    sign,
    edge: (sign === 1 ? g.front : g.back) - sign * i * g.run,
    top: g.bottom + (i + 1) * g.rise,
  })),
);

export function clockFloor(x: number, z: number) {
  if (x < g.back || x > g.front || Math.abs(z - g.axis) > g.width / 2) return;
  // Follow the same stored edges as the mesh, including exact boundary points.
  let level = galleryLevel;
  for (const s of gallerySteps) {
    if ((x - s.edge) * s.sign > 0) level = Math.min(level, s.top - g.rise);
  }
  return level;
}

// The rear wall leaves a continuous south passage. The rail and north
// windows sit at the existing vault limits. No green footprint extends
// into the aisle. Never open a path through the cabinet or plinth.
export const galleryObstacles: ReadonlyArray<
  readonly [x: number, z: number, w: number, d: number, top: number, base?: number]
> = [
  [g.wallX, g.wallZ, 0.28, g.wallWidth, g.ceiling],
  [g.wallX + 0.53, g.wallZ, 0.79, 4.9, galleryLevel + 1.17],
  [g.bronzeX, g.bronzeZ, 1.45, 1.65, galleryLevel + 1.84],
  [
    (eastLip + westLip) / 2,
    g.axis,
    eastLip - westLip + 0.12,
    g.width + 0.7,
    6.96,
    g.ceiling - 0.16,
  ],
  ...[-1, 1].flatMap((side) => [
    [77.43, g.axis + side * 3.406, 0.604, 0.431, 6.96] as const,
    [83.35, g.axis + side * 5.24, 1.55, 1.56, 0.566] as const,
    [82.87, g.axis + side * 11.25, 1.55, 1.56, 0.566] as const,
    [73.38, g.axis + side * 3.55, 5.3, 0.18, g.ceiling] as const,
    [76.04, g.axis + side * 3.41, 0.41, 0.47, 5.13] as const,
    [71.37, g.axis + side * 3.41, 0.38, 0.47, 5.13] as const,
  ]),
];
