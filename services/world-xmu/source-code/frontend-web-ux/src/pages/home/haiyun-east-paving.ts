import type { Campus } from "./campus";
import type { Outline, Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { haiyunEastStop, type HaiyunEastId } from "./haiyun-east-stops";

function stepEdge(id: HaiyunEastId): [Pair, Pair] {
  const { door, yaw, front, width } = haiyunEastStop(`seaside-${id}`)!;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  // Meet the bottom tread underneath its front edge.
  const x = door.x + (front - 0.04) * sin,
    z = door.z + (front - 0.04) * cos;
  const half = width / 2;
  return [
    [x - half * cos, z + half * sin],
    [x + half * cos, z - half * sin],
  ];
}

// The aerial shows the broad pale patches separately from the narrower
// approaches. The outlines follow the visible breaks in the planting.
const e01Apron: Outline = [
  ...stepEdge("E01"),
  [1183.75, 331.04],
  [1180.16, 336.25],
  [1170, 345.4],
  [1169, 354.8],
  [1141, 355],
  [1133.2, 351.8],
  [1134, 344.1],
  [1159.1, 343],
  [1174.5, 333.7],
  [1178.8, 330],
];

const cornerWest: Pair = [1238.95, 402.5];
const cornerEast: Pair = [1242.53, 402];
const laneWest: Pair = [1210.1, 402.15];
const laneEast: Pair = [1215.36, 402.3];
const patchNorthwest: Pair = [1213.2, 408.9];
const patchSouthwest: Pair = [1212.65, 431.4];
const forkWest: Pair = [1181, 451.5];
const forkEast: Pair = [1184.43, 450.17];

const e04Apron: Outline = [
  [1172.4, 385.2],
  [1181.2, 383.9],
  [1190.9, 385.8],
  [1208.5, 387.9],
  [1213, 394.45],
  [1229.1, 394.05],
  ...stepEdge("E04"),
  [1238.6, 394.3],
  cornerEast,
  cornerWest,
  [1230, 401.7],
  laneEast,
  laneWest,
  [1190.35, 397.3],
  [1172.2, 394.8],
];

const e05Corner: Outline = [
  cornerWest,
  cornerEast,
  [1242.84, 412.47],
  [1245.9, 414.56],
  ...stepEdge("E05"),
  [1254.45, 418],
  [1245, 418.15],
  [1241.1, 415.81],
  [1239.7, 412.1],
];

const e08Lane: Outline = [
  laneWest,
  laneEast,
  [1215, 407.7],
  patchNorthwest,
  patchSouthwest,
  [1213.5, 432.7],
  [1202, 443.6],
  forkEast,
  forkWest,
  [1176.6, 453.3],
  [1167.8, 461.3],
  [1164.9, 460.55],
  ...stepEdge("E08"),
  [1169.75, 456.55],
  [1170.5, 453.2],
  [1174, 450],
  [1180, 447.85],
  [1200, 440.45],
  [1210, 431.65],
  [1209.25, 423.7],
  [1209.7, 411.6],
];

const coloredPatch: Outline = [
  patchNorthwest,
  [1236.75, 408.8],
  [1238.2, 420.8],
  [1236, 430.2],
  patchSouthwest,
];

const toRoad: Outline = [
  forkWest,
  [1182.65, 453],
  [1185.55, 460.71],
  // Both lower corners sit on the north edge of road 885682923.
  [1191.48, 469.97],
  [1194.67, 469.54],
  [1188.47, 459.32],
  [1185.43, 451.31],
  forkEast,
];

export function haiyunEastPaving(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const paving = new GradedPaving(c);
  const areas: Outline[] = (c.scene.userData.pavedAreas ??= []);
  const surfaces: [Outline, string][] = [
    [e01Apron, "#bdb9ac"],
    [e04Apron, "#bdb9ac"],
    [e05Corner, "#b6b0a3"],
    [e08Lane, "#b8b2a5"],
    [coloredPatch, "#85988d"],
    [toRoad, "#b8b2a5"],
  ];
  for (const [outline, color] of surfaces) {
    paving.polygon(outline, 0.024, color);
    areas.push(outline);
  }
  paving.finish();
}
