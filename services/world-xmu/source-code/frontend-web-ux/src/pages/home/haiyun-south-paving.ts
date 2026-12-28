import type { Campus } from "./campus";
import type { Outline, Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { haiyunEastStop } from "./haiyun-east-stops";
import { haiyunSouthCourtOutline } from "./haiyun-south-court";

function stepEdge(id: "E35" | "E36" | "E37" | "E38" | "E39"): [Pair, Pair] {
  const { door, yaw, front, width } = haiyunEastStop(`seaside-${id}`)!;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const x = door.x + (front - 0.04) * sin,
    z = door.z + (front - 0.04) * cos;
  return [
    [x - (width / 2) * cos, z + (width / 2) * sin],
    [x + (width / 2) * cos, z - (width / 2) * sin],
  ];
}

function along([x, z]: Pair, [toX, toZ]: Pair, fraction: number): Pair {
  return [x + (toX - x) * fraction, z + (toZ - z) * fraction];
}

const [courtNorthwest, courtNortheast, , courtSouthwest] = haiyunSouthCourtOutline;
const bendInner: Pair = [1286.1, 582.7];
const bendOuter: Pair = [1290.6, 581.1];
const laneWest: Pair = [1251.12, 631.72];
const laneEast: Pair = [1255.65, 633.15];
const spurWest: Pair = [1262.1, 637];
const spurEast: Pair = [1266.9, 637.1];

// The pale wedge turns around the east of the planted courtyard. Its narrow
// return follows the gap between E38 and E39, then reaches the south apron.
const eastLane: Outline = [
  bendOuter,
  [1297.4, 589.8],
  [1303, 599.3],
  [1298.6, 602.9],
  along(courtNorthwest, courtNortheast, 0.4),
  courtNorthwest,
  along(courtNorthwest, courtSouthwest, 0.282),
  [1271.5, 612.22],
  [1257.2, 616.75],
  [1253.48, 623.45],
  [1254, 630.4],
  [1254.15, 632.55],
  laneEast,
  laneWest,
  [1251.85, 629.6],
  [1252.25, 625.7],
  [1251.9, 620.7],
  [1251.5, 615.3],
  [1253.5, 608.3],
  [1260.5, 602],
  [1270, 595.7],
  [1284.1, 588.1],
  bendInner,
];

// Road-facing entrances stop at the existing road rather than repainting
// its curve. The narrower spur meets the darker surface south of E39.
const roadsideSpur: Outline = [
  spurWest,
  spurEast,
  [1264.5, 644.4],
  [1262.25, 651.2],
  [1258.85, 656.1],
  [1256.35, 652.8],
  [1259.6, 647.7],
  [1261, 640.5],
];

export function haiyunSouthPaving(c: Campus, shared?: GradedPaving) {
  if (c.scene.userData.recordLot) return;
  const paving = shared ?? new GradedPaving(c);
  const northApron: Outline = [
    ...stepEdge("E35"),
    [1253, 565.7],
    [1264.5, 567.3],
    ...stepEdge("E36"),
    [1282.5, 566.6],
    [1286.7, 574.7],
    bendOuter,
    bendInner,
    [1283.1, 576],
    [1280.5, 572.5],
    [1272, 571.1],
    [1257, 571.7],
    [1244.4, 569.2],
    [1243, 565.8],
  ];
  const e37Turn: Outline = [
    [1222.14, 591.05],
    [1228.7, 591.2],
    ...stepEdge("E37"),
    [1237.55, 592.35],
    [1234.1, 594.55],
    [1222.28, 594.28],
  ];
  const southApron: Outline = [
    [1226.88, 631.1],
    [1236.2, 632.3],
    ...stepEdge("E38"),
    [1249.85, 630.45],
    laneWest,
    laneEast,
    [1262, 634],
    ...stepEdge("E39"),
    [1275, 633.55],
    [1279.5, 632.9],
    [1282.4, 634.25],
    along(courtNorthwest, courtSouthwest, 0.86),
    courtSouthwest,
    [1278.2, 638.2],
    [1269, 637.3],
    spurEast,
    spurWest,
    [1253, 636.1],
    [1237.3, 636.2],
    [1228.36, 635.82],
  ];

  const areas: Outline[] = (c.scene.userData.pavedAreas ??= []);
  const surfaces: [Outline, string][] = [
    [northApron, "#b5aea0"],
    [e37Turn, "#b2aa9b"],
    [eastLane, "#c0b7a7"],
    [southApron, "#a6a098"],
    [roadsideSpur, "#b1a89a"],
  ];
  for (const [outline, color] of surfaces) {
    paving.polygon(outline, 0.024, color);
    areas.push(outline);
  }
  if (!shared) paving.finish();
}
