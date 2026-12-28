import type { Campus } from "./campus";
import type { Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { mitres } from "./reservoir-paving";

type Waypoint = [x: number, z: number, width: number];

// Coarse ground alignment from the Haiyun survey, fitted to the game footprints.
// Retain the E09/E11 opening as a narrow connection to the outside bend.
const paths: { line: Waypoint[]; tone: string }[] = [
  {
    line: [
      [1261, 307, 2.3],
      [1260, 322, 2.5],
      [1263, 328, 2.4],
      [1270, 331.6, 1.7],
      [1277, 331.8, 1.5],
      [1286, 335.3, 2],
      [1297.9, 337.8, 2.3],
      [1307, 339.7, 1.6],
      [1318, 340.1, 1.1],
      [1323, 340.35, 1],
      [1328, 341.4, 1.3],
      [1335, 346, 1.7],
      [1336, 354, 2.4],
    ],
    tone: "#b9b19f",
  },
  {
    line: [
      [1263, 328, 2.4],
      [1262.5, 343, 2.6],
      [1262.5, 366, 2.65],
      [1265, 386, 3],
    ],
    tone: "#b5ad98",
  },
  {
    line: [
      [1265, 386, 3],
      [1275.2, 387, 3],
      [1285, 389.4, 3.2],
      [1293, 386.8, 3],
      [1311, 373.5, 3],
      [1328, 361.2, 3],
      [1336, 354, 2.4],
    ],
    tone: "#beb5a1",
  },
  {
    line: [
      [1293, 386.8, 2.4],
      [1297, 397, 2.6],
      [1298, 408.8, 2.6],
      [1303, 419.8, 2.4],
      [1310.5, 420, 2.4],
      [1323, 410.4, 2.4],
      [1331.23, 400.58, 2],
    ],
    tone: "#b6ad99",
  },
  {
    line: [
      [1310.5, 420, 2.4],
      [1312.5, 430, 2.5],
      [1320.5, 439.5, 2.4],
      [1332, 434, 2.3],
      [1344.92, 422.2, 2],
    ],
    tone: "#b6ad99",
  },
  {
    line: [
      [1303, 419.8, 2.4],
      [1295, 412, 2.5],
      [1283, 412, 2.5],
      [1273, 418.2, 2.5],
      [1270.7, 428.4, 2.6],
      [1278, 437.5, 2.6],
      [1292.7, 451.5, 2.7],
      [1298, 458.8, 2.5],
      [1300, 463.4, 2.3],
      [1290, 468.2, 2.4],
      [1284.6, 476, 2.3],
      [1285.2, 486.5, 2.3],
      [1292.5, 496, 2.5],
    ],
    tone: "#a9a38f",
  },
  // A modest shared path below the four existing entries, tied to the curved road.
  {
    line: [
      [1217, 478.8, 2.4],
      [1217, 487, 2.55],
      [1217, 503, 2.55],
      [1220, 515, 2.5],
      [1227.5, 522, 2.7],
      [1232, 525, 2.8],
      [1244, 530, 2.8],
      [1256, 533, 2.6],
      [1270, 536, 2.65],
      [1286, 538, 2.6],
      [1296.5, 537.5, 2.6],
      [1302, 529, 2.55],
      [1301, 516, 2.55],
      [1297.3, 504.5, 2.55],
    ],
    tone: "#aaa28f",
  },
];

// These short connections end at the outer edge of the existing treads.
const approaches: Waypoint[][] = [
  [
    [1297.9, 337.8, 1.85],
    [1299.7, 335.25, 1.85],
  ],
  [
    [1275.2, 387, 2],
    [1275.14, 385.35, 2],
  ],
  [
    [1311, 373.5, 2],
    [1309.62, 369.47, 2],
  ],
  [
    [1292.7, 451.5, 2],
    [1294.45, 449.44, 2],
  ],
  [
    [1311.4, 485.1, 2.45],
    [1306.05, 479.62, 2.45],
  ],
  [
    [1227.5, 522, 1.8],
    [1231.22, 511.72, 1.8],
  ],
  [
    [1244, 530, 1.8],
    [1250.63, 524.33, 1.8],
  ],
  [
    [1270, 536, 1.8],
    [1265.07, 527.06, 1.8],
  ],
  [
    [1286, 538, 1.8],
    [1283.87, 531.94, 1.8],
  ],
];

export function haiyunEastPaths(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const paving = new GradedPaving(c);
  const areas: Pair[][] | undefined = c.high ? (c.scene.userData.pavedAreas ??= []) : undefined;

  function lay(line: Waypoint[], tone: string, height: number) {
    const joins = mitres(line.map(([x, z]) => [x, z]));
    const edges = line.map(([x, z, width], i): [Pair, Pair] => {
      const [nx, nz] = joins[i]!;
      const half = width / 2;
      return [
        [x - nx * half, z - nz * half],
        [x + nx * half, z + nz * half],
      ];
    });
    for (let i = 1; i < edges.length; i++) {
      const [left, right] = edges[i - 1]!;
      const [nextLeft, nextRight] = edges[i]!;
      const footprint = [left, right, nextRight, nextLeft];
      paving.quad(footprint, height, 0, tone);
      areas?.push(footprint);
    }
  }

  // Offset the overlapping joints so differently colored paths do not flicker.
  for (const [index, { line, tone }] of paths.entries()) lay(line, tone, 0.021 + 0.0015 * index);
  for (const line of approaches) lay(line, "#b3aa97", 0.019);
  paving.finish();
  c.scene.children.at(-1)!.name = "haiyun-east-paths";
}
