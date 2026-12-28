import { inCourtBounds, northCourtBounds, northCourtSoil, northCourtZ } from "./north-court-plan";
import { courtTrees } from "./gym-court-plan";
import { campusRows, poetryWallAddedTrees, poetryWallTrees, type CampusRow } from "./campus-rows";
import { squareTrees, artsVerge, topSoil } from "./arts-square-plan";
import { stepRise } from "./apron";
import { equipment, deckLevel } from "./exercise-deck";
import { beforeStand, earlyBend, edition, revisedGround, laterBend, originalPlan } from "./edition";
import { rows, belts, streetSide, type Plot } from "./sports-canopy";
import { libraryBeds, offset, track } from "./fixtures";
import { pitchY, inField } from "./field-plan";
import { links, walks } from "./covered-plan";
import { wallRoad } from "./wall-plan";
import { gap, seeded, wings, inside, pond, pathWidth, survey } from "./site";
export type Tree = {
  x: number;
  z: number;
  h: number;
  r: number;
  seed: number;
  tone: number;
  y: number;
  plot?: Plot;
  number?: number;
  retained?: boolean;
  exerciseBed?: boolean;
  bank?: boolean;
  northGarden?: boolean;
  willow?: boolean;
  eastBank?: boolean;
  arts?: boolean;
  campusRow?: CampusRow;
  movedToVerge?: boolean;
  movedToWallVerge?: boolean;
  poetryVerge?: boolean;
  courtTree?: boolean;
  clipped?: boolean;
  leanX?: number;
  leanZ?: number;
  recentTrunk?: boolean;
};

// Both lake photographs show two crowns by the gable and one farther
// along the Chengde wing. The dry stem sites and heights are estimates.
export const willows: Tree[] = edition
  ? []
  : [
      { x: 114.72, z: -117.2, h: 7.85, r: 2.44 },
      { x: 115.44, z: -122.61, h: 7.32, r: 2.13 },
      { x: 130.44, z: -130.62, h: 8.46, r: 2.82 },
      // The 2025 canopy nearly closes over the northern fork. Positions,
      // species on this bank and individual trunk sizes remain estimates.
      { x: 140.64, z: -122.84, h: 8.24, r: 2.89, eastBank: true },
    ].map((site, i) => ({ ...site, y: 0.05, seed: 82061 + i, tone: 0.37, willow: true }));
export const lakeBeds = edition
  ? []
  : [
      { x: 139.23, z: -106.76, width: 1.22, depth: 4.96, height: 0.58, yaw: -0.16 },
      { x: 140.66, z: -111.69, width: 1.16, depth: 5.45, height: 0.63, yaw: -0.39 },
    ];
// 晚26 shows both rows of the blue warning clear of the first stone lion.
// Place it in the hedge, facing the east approach. Offset inferred in metres.
export const lakeWarning = { x: 139.64, z: -107.99, yaw: 1.02 };

// 006, 078. MV at 91 s shows thin jointed stems behind a low stone edge.
// Their positions are inferred, keeping the cross paths and the porch clear.
const bambooSouth = -87.89;
const bambooNorth = wallRoad.south + 0.96;
export const bambooBeds = edition
  ? []
  : [
      { x: 65.02, z: -112.55, width: 1.04, depth: 8.4, height: 4.75 },
      {
        x: 64.91,
        z: (bambooSouth + bambooNorth) / 2,
        width: 1.22,
        depth: bambooSouth - bambooNorth,
        height: 5.24,
      },
    ];

// The August 2025 overhead view constrains the connected canopy, not
// individual stems. Stagger the crowns along the two sides of 470178253.
const garden: [number, number, number, number][] = [
  [42.15, -124.45, 8.87, 3.18],
  [44.02, -116.14, 10.41, 4.34],
  [52.27, -114.72, 10.72, 4.53],
  [56.95, -110.51, 8.54, 3.23],
  [49.61, -108.02, 11.34, 4.93],
  [55.39, -103.14, 9.85, 4.17],
  [47.31, -101.32, 9.73, 4.11],
  [42.01, -97.08, 10.65, 4.31],
  [51.83, -96.53, 9.98, 4.26],
  [31.37, -97.26, 8.95, 3.85],
];
export const beds = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
].map(([a, s]) => ({ x: 115.5 + a! * 16.5, z: -34 + s! * 19.8, direction: s! }));
export const yards = [northCourtZ, -13.9];
function plantings() {
  const trees: Tree[] = [];
  const r = seeded(90652);
  function add(x: number, z: number, height: number, y = 0, clipped = false) {
    const h = height * (0.87 + 0.24 * r()),
      radius = h * (0.3 + 0.08 * r());
    if (
      inside(x, z, pond) ||
      inField(x, z) ||
      wings.some(
        ([, u, v, w, d]) =>
          Math.abs(x - u) < w / 2 + radius + 0.36 && Math.abs(z - v) < d / 2 + radius + 0.36,
      )
    )
      return;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < (t.r + radius) * 0.56)) return;
    trees.push({
      x,
      z,
      h,
      r: radius,
      seed: Math.floor(r() * 1e7),
      tone: r(),
      y,
      ...(clipped && { clipped }),
    });
  }
  function row(x: number, z: number, u: number, v: number, n: number, h: number, spread = 0.8) {
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      add(x + (u - x) * k + spread * (r() - 0.5), z + (v - z) * k + spread * (r() - 0.5), h);
    }
  }
  for (const { x, z, direction } of beds) {
    add(x - 3, z, 6.9, 0.33, revisedGround);
    add(x + 2.85, z + direction * 1.3, 5.3, 0.33, revisedGround);
    add(x + 4.9, z - direction * 1.14, 3.95, 0.33, revisedGround);
  }
  for (const v of yards)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) add(9 + 10.3 * i, v + s * 6.87 + r() - 1, 6.4 + r() * 2, 0.21);
    }
  row(2, -146, 1, 19, 23, 7.9);
  row(-10, -135, -12, 13, 23, 9.6);
  row(-54, -122, -58.2, -3, 21, 8.9);
  row(12, -91, 58, -90, 8, 7.1);
  row(4, -122, 61, -120, 10, 9.4);
  row(62, -89, 62, -121, 6, 6.54);
  row(74, -91, 74, -113, 5, 5.6);
  row(82, -111.34, 101, -112, 4, 5.75);
  row(82, -97.8, 115, -97.58, 6, 5.27);
  row(109, -132, 126, -132, 4, 5);
  row(143, -149, 143, -120, 5, 7.1);
  row(151.7, -133, 152.6, -59, 12, 5.84, 0.32);
  row(144, -66, 144, -50, 3, 5.8, 0.2);
  row(144, -20, 145, 16, 6, 5.7, 0.5);
  row(162, -156, 162, -57, 13, 8.4);
  row(161, -10, 174, 23, 6, 7.6);
  row(195, -172, 195, 145, 35, 11.7);
  row(-162, -158, 142, -159, 47, 10);
  row(-171, -146, -173, 6, 22, 8.9);
  row(-163, 18, -105, 45, 10, 8.5);
  row(-95, 48, -29, 97, 11, 7.8);
  row(-8, 120, 61, 178, 14, 8.6);
  row(61, 179, 142, 122, 14, 8.8);
  row(143, 120, 183, 38, 13, 7);
  // Keep the southern row beyond the last curved running lane.
  row(-91.2, 23.2, -93.4, 44, 6, 8.1);
  row(-80, 58, -26, 66, 8, 7.4);
  row(-12, 72, 11, 83, 5, 7.3);
  row(2, 22, 136, 25, 23, 8.3);
  row(58, 65, 135, 65, 11, 7.1);
  row(58, 109, 115, 109, 10, 7.5);
  row(69, 131, 131, 131, 10, 6.3);
  row(155, 77, 135, 116, 8, 7.8);
  row(5, 64, 5, 114, 9, 6);
  row(16, 81, 15, 115, 6, 6.7);
  // Apply the final clearances after seeding. A local change to one road
  // must not move the rest of the avenue into existing saves.
  const ways = survey.filter(({ kind }) => kind === "building" || pathWidth(kind));
  const roofs = [
    ...links,
    ...walks.map(({ x, z, step, bays }) => {
      const end = z + step * bays;
      return [x - 2.46, x + 2.46, Math.min(z, end) - 0.5, Math.max(z, end) + 0.5] as const;
    }),
  ];
  return trees.filter(({ x, z, h, r }) => {
    // Canopies shade the pavement, trunks stay off it. Both must clear
    // the walls of the north-up survey and the roofs of the covered route.
    for (const { kind, p } of ways) {
      const wall = kind === "building";
      if (wall && inside(x, z, p)) return false;
      const margin = wall ? r + 0.1 : pathWidth(kind) / 2 + h * 0.045;
      for (let i = 1; i < p.length; i++) if (gap(x, z, p[i - 1]!, p[i]!) < margin) return false;
    }
    return !roofs.some(
      ([l, u, n, s]) => Math.hypot(Math.max(l - x, 0, x - u), Math.max(n - z, 0, z - s)) < r,
    );
  });
}
// Stable by row and index, independent of the detail tier or the district.
const plantMap = { ...rows, ...belts };
const traced: Tree[] = (Object.keys(plantMap) as (keyof typeof plantMap)[]).flatMap((plot) =>
  plantMap[plot].map(([x, z, h, r], i) => {
    const seed = (plot.charCodeAt(0) * 101 + (plot.charCodeAt(1) || 0)) * 101 + i;
    const tone = seeded(seed * 739)();
    const y =
      plot === "SW"
        ? pitchY + 2 * stepRise + 0.39
        : plot === "E"
          ? 0.155
          : streetSide(plot)
            ? 0.085
            : 0.06;
    return { plot, number: i + 1, x, z, h, r, y, seed, tone };
  }),
);
// The long avenues are visible in fragments or overlap the classroom
// gardens. Retain existing stems where the photo only constrains a belt.
// Keep the seed stream intact outside the replacement plots.
function beltAt(x: number, z: number): Plot | undefined {
  if (z < -153 && x >= -86 && x < -29) return "N";
  if (z > 20 && z < 26 && x > 74 && x < 119) return "NE";
  if (z < -130 && z > -147 && x > -14 && x < 3) return "I";
  if (x > -14 && x < 3 && z >= -125 && z < 5) {
    return z < -60 ? "A" : z < -29 ? "Q" : "C";
  }
}
// Two rows on the early grass, in survey order from the west.
// These replace the four corner beds and post-construction street edge.
// Dimensions are estimates. Do not reuse a later satellite image as a count.
const historic: Tree[] = [];
if (earlyBend) {
  for (const [plot, samples] of [
    [
      "bend",
      [
        [-152.13, 21.38, 5.34, 2.21],
        [-143.43, 19.9, 5.46, 2.13],
        [-136.28, 21.43, 5.23, 2.42],
        [-130.38, 22.63, 6.16, 2.54],
        [-124.2, 23.77, 5.85, 2.03],
        [-118.4, 25.3, 5.44, 1.98],
        [-112.25, 26.9, 5.38, 2.09],
        [-103.97, 25.73, 5.48, 2.34],
        [-97.75, 23.82, 5.03, 2.28],
        [-92.1, 22.63, 5.17, 2.1],
      ],
    ],
    [
      "verge",
      [
        [-128.63, 31.38, 4.33, 1.76],
        [-122, 34.13, 4.25, 1.67],
        [-116, 37.13, 4.59, 1.88],
        [-109.88, 39.75, 4.24, 1.71],
        [-103.83, 43.6, 4.94, 1.98],
        [-99.05, 47.48, 4.13, 1.54],
        [-91.88, 49.13, 4.23, 1.61],
      ],
    ],
  ] as const)
    for (const [i, [x, z, h, r]] of samples.entries()) {
      const seed = 20120818 + historic.length;
      historic.push({
        plot,
        x,
        z,
        y: 0.056,
        h,
        r,
        seed,
        tone: seeded(seed * 919)(),
        number: i + 1,
      });
    }
}
// In the 2012 photograph there is a planted strip where the western
// seats will later be. Individual stems in that strip cannot be counted.
// Local field coordinates anchor the roots on the lowered surface and
// leave a clear lane between the trees and the eight running lanes.
if (beforeStand) {
  // These two trunks come from the ground view, not a new count of
  // independently identified crowns in the overhead image.
  for (const [i, [x, z]] of equipment.beds.entries())
    historic.push({
      x,
      z,
      y: deckLevel + 0.336,
      h: i ? 4.94 : 4.62,
      r: i ? 2.12 : 2.46,
      seed: 120765 + i,
      tone: 0.21,
      exerciseBed: true,
    });
  const r = seeded(3026);
  const groups = [
    [-70, -53, 4],
    [-47, -25, 5],
    [-19, 1, 4],
    [7, 34, 6],
    [43, 73, 6],
  ] as const;
  let number = 0;
  for (const [a, b, n] of groups) {
    for (let i = 0; i < n; i++) {
      const v = a + ((b - a) * i) / (n - 1) + r() * 0.94;
      const [x, z] = offset(track, -53.5 + 1.43 * r(), v);
      const h = 4.6 + r() * 2.3;
      historic.push({
        plot: "straight",
        number: ++number,
        x,
        z,
        y: pitchY,
        h,
        r: h * (0.332 + r() * 0.079),
        seed: 201208180 + number,
        tone: r(),
      });
    }
  }
}
// The aerial shows planted verges on both sides of the paved continuation.
// Retain the existing crowns and clear the stems from the drive and its curbs.
const wallVerge = new Map([
  [6559344, -98.62],
  [1454211, -105.15],
  [78016, -104.89],
  [78017, -98.09],
  [663067, -104.75],
  [663069, -104.85],
  [663070, -98.38],
  [663071, -98.29],
]);
function landscape() {
  const existing = plantings();
  if (laterBend) existing.push(...courtTrees.map((t) => ({ ...t })));
  if (originalPlan) return existing;
  const unique = existing.filter(({ x, z }) => {
    if (x < -165 || (x < -86 && z < -153) || (x < -49 && x > -62 && z > -130 && z < 2))
      return false;
    // The northern grove stops at the end of the basketball courts.
    // Keep the two garden pockets and the paved foreground between them.
    if (x > -14 && x < 3 && z > -58 && z < 5) {
      if (x < 0 || (z > -37 && z < -14) || z < -53 || z > 0) return false;
    }
    if (x < -89 && z > 12 && z < 53) return false;
    // The procedural row previously ran straight through the tiled
    // apron. The two separate stone pits follow the entrance photo.
    if (!edition && x > 4 && x < 5.5 && z > 62 && z < 77) return false;
    return true;
  });
  for (const t of unique) {
    // 光26 (c42d8c7c0202, 949e8371a887) shows clear paving through the
    // covered-walk junction and trunks beyond the library-side curb.
    if (laterBend && t.seed === 2880213) {
      t.x = 75.4;
      t.z = -98.6;
      t.movedToVerge = true;
    }
    const plot = beltAt(t.x, t.z);
    if (plot) ((t.plot = plot), (t.retained = true));
  }
  // A gap between the Chengde footpath and the north pool. The aerial
  // constrains the canopy edge (F4), not the exact stem location or count.
  unique.push({
    x: 137.7,
    z: -129.2,
    h: 5.68,
    r: 1.36,
    y: 0.06,
    seed: 91820,
    tone: seeded(38)(),
    bank: true,
  });
  if (!edition) {
    unique.push(...willows, ...campusRows(), ...poetryWallTrees);
    const bankSites = [
      [134.46, -130.76, 8.2, 2.57],
      [141.36, -116.45, 7.88, 2.36],
      [141.08, -110.34, 6.72, 2.08],
    ] as const;
    bankSites.forEach(([x, z, h, r], i) => {
      const seed = 71021 + i;
      unique.push({ x, z, h, r, seed, eastBank: true, y: 0.05, tone: seeded(seed)() * 0.59 });
    });
    [...squareTrees, ...artsVerge].forEach((p, i) => {
      const seed = 23071 + i;
      unique.push({
        ...p,
        seed,
        arts: true,
        y: i < squareTrees.length ? topSoil : 0.04,
        tone: seeded(seed * 239)() * 0.71,
      });
    });
    garden.forEach(([x, z, h, r], i) => {
      const seed = 78011 + i;
      unique.push({ x, z, h, r, seed, y: 0.04, tone: seeded(seed * 239)(), northGarden: true });
    });
  }
  if (earlyBend)
    return [...unique, ...traced.filter((t) => t.plot !== "SW" && t.plot !== "S"), ...historic];
  const all = [...unique, ...traced];
  for (const tree of all) {
    const z = wallVerge.get(tree.seed);
    if (z === undefined) continue;
    tree.z = z;
    tree.movedToWallVerge = true;
  }
  return all;
}
const planted = landscape();
// Keep the historical generated stems for old save validation. Filter only
// the north quadrangle's own row and retain the RNG sequence campus-wide.
export const previousNorthCourtTrees = revisedGround
  ? planted.filter((t) => !t.plot && t.y === 0.21 && inCourtBounds(t.x, t.z, northCourtBounds))
  : [];
const northCourtTreeSet = new Set(previousNorthCourtTrees);

// ad330a4c531a and the two views from the west show scattered rounded
// crowns in the west bed, a taller central tree, and denser groups to
// the east. Compare the crown spread with 9d748ff9267e and 76f289611266.
// Keep all stem positions and heights for collision and save compatibility.
const courtClumps = [
  // West bed, from the larger crown in the south to the lower north rows.
  [
    [17.4, -50.45, 5.45, 1.9, 0.53],
    [24.2, -50.1, 2.85, 1.6, 0.36],
    [18.2, -54.6, 1.1, 0.88, 0.18],
    [23.5, -54.8, 1.05, 0.65, 0.53],
    [14.3, -51, 1.25, 0.76, 0.42],
  ],
  // Centre bed, keeping the ends and the cross aisle clear.
  [
    [41.35, -57.4, 5.7, 1.82, 0.57],
    [34.4, -60.7, 1.3, 0.88, 0.4],
    [44.8, -60.5, 1.5, 0.92, 0.18],
    [35.2, -51.2, 1.15, 0.75, 0.48],
    [45.1, -51, 1.3, 0.9, 0.32],
  ],
  // Eastern beds within the current geometry, with an open cross aisle.
  [
    [55.8, -61.65, 5.8, 1.65, 0.39],
    [56.1, -57.9, 5.1, 1.76, 0.47],
    [53.6, -55.7, 1.3, 0.82, 0.53],
  ],
  // The registered aerial views show a broad west crown and foliage
  // nearer the south bed's north edge. Keep both crowns inside the bed
  // so the gray cross aisle and the east arcade stay clear.
  [
    [54.1, -45.43, 6.2, 1.35, 0.45],
    [56.53, -45.41, 5.61, 1.29, 0.25, { leanZ: -0.3 }],
  ],
] as const;
export const northCourtTrees: readonly Tree[] = revisedGround
  ? courtClumps.flatMap((clump, bed) =>
      clump.map(([x, z, h, r, tone, pose], index) => ({
        x,
        z,
        h,
        r,
        tone,
        y: northCourtSoil,
        seed: 140001 + bed * 10 + index,
        ...pose,
      })),
    )
  : [];
// The east arm has low planting in the aerial view. Use compact crowns
// beside the arcade, clear of the aisle and the two exposed bases.
export const northCourtEastTrees: readonly Tree[] = revisedGround
  ? [
      { x: 60.22, z: -55.72, h: 2.95, r: 0.59, tone: 0.44, seed: 140041, y: northCourtSoil },
      { x: 62.16, z: -55.72, h: 2.45, r: 0.58, tone: 0.57, seed: 140042, y: northCourtSoil },
      { x: 63.6, z: -55.53, h: 1.83, r: 0.38, tone: 0.31, seed: 140043, y: northCourtSoil },
    ]
  : [];
// cb9e777db648 and b0f471ef9cdc show dark clipped crowns behind the low
// planting. Reuse the four existing round beds and their walk blockers.
// The crown dimensions and stem positions within the beds are estimates.
export const archTrees: Tree[] = [-1, 1].flatMap((side) =>
  libraryBeds(side).map(({ x, z, crown }, index) => ({
    x,
    z,
    h: crown * 2.32,
    r: crown * 1.13,
    y: 0.3,
    seed: 340210 + index + (side > 0 ? 2 : 0),
    tone: index === 0 ? 0.33 : 0.57,
    clipped: true,
  })),
);
// 069 and 070. The crowns in e50a70cacbff and 24ba3fa3bc09 leave open
// ground between the teaching wings and the side doors. The obscured
// stem sites and crown dimensions are estimated within the grassy pockets.
export const westLinkTrees: readonly Tree[] = revisedGround
  ? [
      { x: 74.45, z: -77.9, h: 6.35, r: 2.05, seed: 69031, tone: 0.24, y: 0, recentTrunk: true },
      { x: 73.85, z: 9.85, h: 6.58, r: 1.94, seed: 70031, tone: 0.53, y: 0, recentTrunk: true },
    ]
  : [];
export const trees = revisedGround
  ? [
      ...planted.filter((tree) => !northCourtTreeSet.has(tree)),
      ...poetryWallAddedTrees,
      ...northCourtTrees,
      ...northCourtEastTrees,
      ...archTrees,
      ...westLinkTrees,
    ]
  : planted;
export const photoTrees = trees.filter((t) => t.plot);
export const streetTrees = photoTrees.filter((t) => streetSide(t.plot!));
