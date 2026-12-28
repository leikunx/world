import type { Campus } from "./campus";
import type { Outline, Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { mitres } from "./reservoir-paving";

type Waypoint = [x: number, z: number, width: number];

// Align the aerial's light ground strips to the game footprints and road verges.
const lanes: Waypoint[][] = [
  // From the northern bend, between E16 and E17 and round E19 to the road.
  [
    [1156, 493.5, 2.15],
    [1157.7, 500.3, 1.55],
    [1158.5, 505, 1],
    [1158.27, 506.4, 0.96],
    [1158.25, 507.4, 1.02],
    [1159.5, 512.5, 1.8],
    [1162.5, 515.1, 2],
    [1166.35, 514.8, 2],
    [1171.5, 515.8, 2],
    [1171.1, 519.7, 1.65],
    [1172.1, 524, 1.6],
    [1175.7, 526.1, 2.1],
    [1179.15, 526.0, 2.3],
    [1187, 525.0, 2.45],
    [1194, 523.0, 2.55],
    [1199.05, 523, 2.45],
    [1204, 520.2, 2.35],
    [1204.5, 508, 2.35],
    [1204.5, 491, 2.45],
    [1203, 478.4, 2.5],
  ],
  // The passage by E21 and the turn to the western road.
  [
    [1172.1, 524, 1.6],
    [1169, 526.7, 1.7],
    [1167.65, 531.2, 1.85],
  ],
  [
    [1155.2, 535.55, 1.9],
    [1158.08, 535.7, 1.38],
    [1159.5, 532.55, 1.4],
    [1164.5, 532.35, 1.55],
    [1167.65, 531.2, 1.85],
  ],
  [
    [1129.5, 533, 1.95],
    [1134, 540, 2.05],
    [1138.7, 542.6, 2.2],
    [1146.8, 540.2, 2.4],
    [1155.2, 535.55, 1.9],
  ],
  // The east end is open around E22, with smaller branches towards the central gap.
  [
    [1187, 525.0, 2.45],
    [1192, 527, 2.2],
    [1195.5, 532, 2.15],
    [1195.7, 537.5, 2.2],
    [1191.4, 543, 2.25],
    [1187.3, 547, 2.4],
    [1179.55, 553.4, 2.35],
    [1172.9, 551.45, 2.2],
    [1170.2, 545.9, 1.65],
  ],
  [
    [1158.04, 528.77, 1.05],
    [1157.83, 532, 1.5],
    [1155.2, 535.55, 1.9],
  ],
  // The E23–25 opening pinches at the existing wall corner.
  [
    [1172.9, 551.45, 2.2],
    [1168, 551, 1.9],
    [1164, 553.2, 1.6],
    [1160.9, 556, 1.55],
    [1159.05, 557.6, 1.11],
    [1156.5, 558.65, 1.3],
    [1153.89, 561.07, 1.25],
    [1148.62, 567.18, 0.78],
    [1147.5, 567.6, 1.05],
    [1146.92, 568.48, 1.28],
  ],
  // Around the outside of E26 to the south-facing entries.
  [
    [1164, 553.2, 1.6],
    [1165.1, 559.3, 1.8],
    [1169.4, 565.7, 1.8],
    [1170.1, 569.8, 1.62],
    [1167.5, 572.5, 1.75],
    [1165.72, 575.3, 1.8],
    [1164, 579, 1.85],
    [1158.8, 581.8, 1.6],
  ],
  // Below the compact group, with connections to the east verge and E29.
  [
    [1158.8, 581.8, 1.6],
    [1156, 586, 1.8],
    [1152.0, 590.55, 1.85],
    [1149, 594.8, 1.95],
    [1149.9, 600.2, 2.2],
    [1156.5, 603.55, 2.4],
    [1170, 602.8, 2.2],
    [1184, 602, 2.2],
    [1196.5, 600, 2.2],
    [1202, 596, 2.05],
  ],
  [
    [1202, 596, 2.05],
    [1207.9, 595.7, 2.35],
    [1210.8, 595.4, 2.3],
    [1216.3, 595.4, 2.4],
  ],
  [
    [1202, 596, 2.05],
    [1198, 607, 2.05],
    [1197.4, 618.4, 2.15],
    [1195.5, 624.1, 2.15],
    [1184.5, 625, 2.15],
    [1171.45, 623.42, 2],
  ],
];

// Connect the lanes to existing stair toes, including both long buildings.
const approaches: Waypoint[][] = [
  [
    [1164, 579, 1.85],
    [1167.1, 585.8, 1.9],
    [1173.85, 590.8, 2.2],
    [1180.9, 590.2, 2.1],
    [1181.28, 586.51, 1.9],
  ],
  [
    [1212.79, 633.63, 2],
    [1216.5, 634.7, 2.1],
    [1221.1, 634.9, 2.2],
  ],
  [
    [1159.5, 512.5, 1.8],
    [1157.4, 515.2, 1.85],
    [1154.49, 513.65, 1.7],
    [1152.88, 511.7, 1.6],
  ],
  [
    [1166.35, 514.8, 1.65],
    [1166.88, 512.59, 1.55],
  ],
  [
    [1179.15, 526, 1.65],
    [1178.89, 523.76, 1.65],
  ],
  [
    [1199.05, 523, 1.7],
    [1199.15, 520.26, 1.7],
  ],
  [
    [1155.2, 535.55, 1.75],
    [1152.35, 533.38, 1.7],
  ],
  [
    [1167.65, 531.2, 1.65],
    [1166.83, 528.74, 1.6],
  ],
  [
    [1159.05, 557.6, 1.1],
    [1157.68, 555.79, 1.5],
  ],
  [
    [1170.2, 545.9, 1.65],
    [1168.61, 543.5, 1.55],
  ],
  [
    [1152, 590.55, 1.65],
    [1150.38, 589.1, 1.6],
  ],
  [
    [1187.3, 547, 1.8],
    [1186.1, 543.97, 1.8],
  ],
  [
    [1165.72, 575.3, 1.8],
    [1164.26, 572.46, 1.75],
  ],
];

function pave(paving: GradedPaving, areas: Outline[], line: Waypoint[], y: number, tone: string) {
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
    paving.quad(footprint, y, 0, tone);
    areas.push(footprint);
  }
}

export function haiyunAlleyPaving(c: Campus, shared?: GradedPaving) {
  if (c.scene.userData.recordLot) return;
  const paving = shared ?? new GradedPaving(c);
  const areas: Outline[] = (c.scene.userData.pavedAreas ??= []);
  // Narrow branch entries tuck beneath the overlapping lane surface.
  for (const [index, line] of lanes.entries())
    pave(paving, areas, line, 0.021 + index * 0.0012, "#aaa69a");
  for (const line of approaches) pave(paving, areas, line, 0.018, "#b4ab99");
  if (!shared) paving.finish();
}
