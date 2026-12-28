import { laterBend, revisedGround } from "./edition";
import { offset, versePath, type Frame } from "./fixtures";
import type { Tree } from "./plantings";
import { boundary, line, seeded } from "./site";

// 俯25 constrains the cover on either side of the lane and the breaks at
// cross paths. Heights, individual stems and species are estimates. Do not
// reseed existing trees or import these rows into the comparison layouts.
export type CampusRow = "staff" | "residence" | "lane" | "arcade" | "kitchen" | "relief";

// 046. The aerial and bend photograph place taller crowns on the dormitory
// side of the road, between the two crossings. The stems are estimated.
// Add these after the older rows so existing stems keep their seeds.
export const poetryWallTrees: Tree[] = laterBend
  ? (
      [
        [146.97, 84.93, 6.9, 2.38],
        [149.43, 91.41, 6.48, 1.98],
        [147.36, 96.73, 6.15, 1.88],
        [143.91, 104.5, 6.32, 1.91],
      ] as const
    ).map(([x, z, h, r], i) => {
      const seed = 460210 + i;
      return {
        x,
        z,
        h,
        r,
        seed,
        poetryVerge: true,
        y: 0.035,
        tone: 0.12 + seeded(seed * 739)() * 0.48,
      };
    })
  : [];

const [wallX, wallZ] = versePath.at(-2)!;
const [wallEndX, wallEndZ] = versePath.at(-1)!;
const wallYaw = -Math.atan2(wallEndZ - wallZ, wallEndX - wallX);
export const poetryWallFrame: Frame = [wallX, wallZ, wallYaw];
const [branchX, branchZ] = line(470178201)[0]!;
const branchStation = (branchX - wallX) * Math.cos(wallYaw) - (branchZ - wallZ) * Math.sin(wallYaw);
export const poetryWallBeds = [
  [6.25, branchStation - 5.75],
  [branchStation + 5.75, 68.75],
] as const;
export const poetryWallBedTop = 0.117;

function wallTrees([start, end]: readonly [number, number], run: number, y: number): Tree[] {
  const span = end - start - 1.5;
  const intervals = Math.ceil(span / 2.13);
  const random = seeded(46046 + run);
  return Array.from({ length: intervals + 1 }, (_, i) => {
    const seed = 460310 + run * 100 + i;
    const [x, z] = offset(
      poetryWallFrame,
      start + 0.75 + (i * span) / intervals + 0.28 * (random() - 0.5),
      0.79 + 0.025 * random(),
    );
    const lean = 0.88 + 0.18 * random();
    return {
      x,
      z,
      y,
      h: 5.55 + 0.85 * random(),
      r: 0.742 + 0.045 * random(),
      seed,
      tone: 0.18 + 0.42 * random(),
      leanX: Math.sin(wallYaw) * lean,
      leanZ: Math.cos(wallYaw) * lean,
      recentTrunk: true,
    };
  });
}

// 046. The dormitory branch crosses the green on the far side of the ring
// road. Continue the aerial's wall-side tree belt through the hedge at grade.
// The crowns obscure the individual stems, so keep the adjacent planting rhythm.
export const poetryWallGapTrees: readonly Tree[] = revisedGround
  ? wallTrees([poetryWallBeds[0][1], poetryWallBeds[1][0]], 2, 0.045)
  : [];

export const poetryWallAddedTrees: readonly Tree[] = revisedGround
  ? [
      ...poetryWallBeds.flatMap((bed, run) => wallTrees(bed, run, poetryWallBedTop)),
      ...poetryWallGapTrees,
    ]
  : [];

export function campusRows() {
  const rows: Tree[] = [];
  if (!laterBend) return rows;
  function add(
    row: CampusRow,
    x: number,
    z: number,
    height: number,
    radius: number,
    leanZ = 0,
    seedZ = z,
  ) {
    const seed = (Math.round(100 * x) * 25331 + Math.round(100 * seedZ)) >>> 0;
    const random = seeded(seed);
    rows.push({
      x,
      z,
      seed,
      y: 0.04,
      h: height * (0.94 + 0.12 * random()),
      r: radius * (0.94 + 0.12 * random()),
      tone: random() * 0.68,
      campusRow: row,
      leanZ,
    });
  }
  // 029. The service lane continues around the bend at the south corner.
  const b = versePath.at(-1)!;
  const c = boundary[boundary.findIndex(([x, z]) => x === b[0] && z === b[1]) + 1]!;
  for (let i = 1; i <= 18; i++) {
    const t = i / 19;
    add("staff", b[0] + (c[0] - b[0]) * t - 0.8, b[1] + (c[1] - b[1]) * t - 1.14, 7.8, 3.06);
  }
  for (const [x, z] of [
    [62.9, 158.3],
    [68.1, 155.3],
    [73.7, 154.6],
    [64.28, 163.42],
    [69.65, 160.12],
    [93.9, 144.86],
    [94.36, 138.86],
    [99.2, 141.36],
    [59.98, 136.69],
    [64.65, 136.9],
    [84.8, 136.15],
  ] as const)
    add("staff", x, z, 8.4, z < 137 ? (x < 62 ? 1.88 : 2.62) : 3.38);
  // 046 / 073. 俯25 shows taller planting by the dormitories and in
  // separate green pockets, with an opening at the branch road.
  for (const [x, z] of [
    [166.2, 43.8],
    [164.3, 48.65],
    [163.6, 54.2],
    [164.65, 59.5],
    [161.32, 63.47],
    [151.12, 64.87],
    [155.91, 65.52],
    [148, 77.91],
  ] as const)
    add("residence", x, z, 8.3, 3.25);

  // 059. Each side of the road has a different rhythm. Along the narrow
  // southern verge train the high branches away from the classroom walls.
  for (const x of [
    3.55, 9.5, 14.6, 20.14, 30.23, 44.65, 51.92, 64.88, 70.47, 77.73, 85.32, 93.76, 101.24, 109.16,
    115.69, 122.43, 129.34, 134.46,
  ])
    add(
      "lane",
      x,
      27.82 + 0.23 * Math.sin(x),
      9.38,
      x === 51.92 ? 3.29 : 4.08,
      x < 30 ? 2.85 : 1.92,
    );
  add("lane", 25.85, 26.24, 9.13, 3.88, 3.67);
  add("lane", 40.58, 26.54, 9.21, 4.06, 3.31);
  add("lane", -1.49, 43.86, 6.9, 1.37, -1.55);
  // Along the dormitory the verge narrows to just over a metre.
  // Slim trees grow opposite the piers, leaving every bay open.
  for (let i = 1; i <= 20; i++) {
    const originalZ = 36.83 + 0.01 * i;
    // Taper the shift toward the narrower east end to clear both edges.
    const vergeShift = 0.1 - (0.05 * (i - 1)) / 19;
    add("lane", 58.6 + 4.2 * i, originalZ + vergeShift, 6.92, 0.98, -1.74, originalZ);
  }
  // 043. The central opening and the south return stay clear of branches.
  for (const [x, z] of [
    [53.12, 43.05],
    [53.08, 47.48],
    [52.82, 57.45],
    [63.13, 63.1],
    [67.7, 61.42],
    [70.5, 61.94],
  ] as const)
    add("arcade", x, z, 6.75, 2.17);
  for (const [x, z] of [
    [9.78, 105.73],
    [10.44, 114.29],
    [12.45, 117.43],
    [19.44, 122.76],
    [19.43, 127.09],
    [26.82, 134.81],
    [30.2, 136.72],
    [36.35, 142.21],
  ] as const)
    add("kitchen", x, z, 8.66, z > 135 ? 1.98 : 3.02);

  // 007, 光26 and 俯25. Taller crowns shade parts of the wall while
  // smaller crowns set back between them leave breaks above the stonework.
  for (const [x, height, radius, lean] of [
    [77.59, 8.85, 2.75, 0.24],
    [83.02, 7.72, 2.22, -0.15],
    [88.65, 9.32, 2.82, 0.46],
    [94.66, 7.45, 2.32, -0.52],
    [100.57, 8.53, 2.67, 0.15],
  ] as const)
    add("relief", x, -108.22 + (x - 78) * 0.022, height, radius, lean);
  return rows;
}
