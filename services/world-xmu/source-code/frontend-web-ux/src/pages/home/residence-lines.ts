import { apartmentGate } from "./east-plan";
import { furongHouses, gardenRail } from "./furong-plan";
import type { Outline } from "./geography";

// East X, south Z, in scene metres. Each run stops at a return, an opening
// or a change in construction. Never close these lines as building polygons.
// Evidence, registration limits and original imagery dates in not-code/residence-walls.md.
export type EdgeKind =
  | "iron"
  | "gate"
  | "pierced"
  | "brick"
  | "rock"
  | "stoneRail"
  | "ledge"
  | "rail"
  | "bank"
  | "lime"
  | "garden";
export type ResidenceEdge = [name: string, kind: EdgeKind, points: Outline];

// The stonework continues west beyond the bend. Only the eastern part
// follows the estimated campus limit. Share their corner, never a span.
export const streetBank = "北二路石坡";
export const bankTurn: [number, number] = [1027, -299.3];

export const residenceLines: ResidenceEdge[] = [
  // The two dark gates stand on perpendicular frontages. The third and fourth blocks step away from the lane.
  [
    "丰庭北院",
    "iron",
    [
      [-629.92, -505.83],
      [-618.55, -531.42],
    ],
  ],
  [
    "丰庭北院",
    "iron",
    [
      [-615.3, -538.73],
      [-608.17, -554.81],
      [-577.09, -541.53],
    ],
  ],
  [
    "丰庭北院",
    "gate",
    [
      [-577.09, -541.53],
      [-572.12, -539.41],
    ],
  ],
  [
    "丰庭北院",
    "iron",
    [
      [-572.12, -539.41],
      [-533.86, -523.08],
      [-544.41, -499.96],
    ],
  ],
  [
    "丰庭东院",
    "gate",
    [
      [-544.41, -499.96],
      [-546.68, -495.07],
    ],
  ],
  [
    "丰庭东院",
    "iron",
    [
      [-546.68, -495.07],
      [-555.38, -476.39],
    ],
  ],
  [
    "丰庭南院",
    "iron",
    [
      [-561.49, -463.24],
      [-567.15, -451.06],
      [-569.4, -449.8],
      [-574, -451.8],
    ],
  ],
  [
    "丰庭西院",
    "iron",
    [
      [-636.83, -490.3],
      [-633.58, -497.61],
    ],
  ],
  [
    "丰庭南院",
    "iron",
    [
      [-599.4, -455.1],
      [-595, -453.7],
      [-592, -458.5],
      [-574, -451.8],
    ],
  ],
  // Red piers by the Guoguang arcades. Openwork by the pale houses opposite.
  [
    "国光路北",
    "brick",
    [
      [-690.44, -602.58],
      [-671.59, -594.52],
    ],
  ],
  [
    "国光路北",
    "brick",
    [
      [-666.08, -592.15],
      [-613.68, -569.72],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-660.7, -664.56],
      [-633.21, -652.55],
    ],
  ],
  [
    "国光北巷",
    "brick",
    [
      [-627.71, -650.15],
      [-596.56, -636.54],
    ],
  ],
  // Stop at the end walls of the existing houses.
  [
    "大南路南",
    "pierced",
    [
      [-695.19, -592.76],
      [-687.83, -589.61],
    ],
  ],
  [
    "大南路南",
    "pierced",
    [
      [-677.95, -585.38],
      [-666.83, -580.62],
    ],
  ],
  [
    "大南路南",
    "pierced",
    [
      [-653.82, -575.05],
      [-640.03, -569.15],
    ],
  ],
  [
    "大南路南",
    "pierced",
    [
      [-627.16, -563.64],
      [-617.97, -559.7],
    ],
  ],
  // The lower wall turns beside the road. The higher cutting follows
  // the north side of the road towards the Lingfeng terraces.
  [
    "凌峰南坡",
    "rock",
    [
      [-542.8, -697.43],
      [-524.3, -689.1],
      [-500.6, -678.5],
      [-488, -672.8],
      [-469, -659.7],
      [-447, -644.6],
      [-433.1, -633.4],
    ],
  ],
  [
    "凌峰西坡",
    "stoneRail",
    [
      [-558.9, -669],
      [-554, -682.7],
    ],
  ],
  // Short retaining returns above the bend.
  [
    "敬贤",
    "ledge",
    [
      [-502.18, -568.52],
      [-509.35, -553.1],
      [-488, -550.5],
    ],
  ],
  [
    "敬贤",
    "ledge",
    [
      [-511.04, -549.47],
      [-517.7, -535.15],
    ],
  ],
  // The cut behind Qinye follows the bank, clear of the dining forecourt.
  [
    "勤业路",
    "ledge",
    [
      [-448, -455],
      [-435, -465],
      [-407, -464],
      [-381, -466],
    ],
  ],
  [
    "勤业路",
    "bank",
    [
      [-446, -445],
      [-428, -436],
      [-420, -435],
      [-386, -433],
    ],
  ],
  // Low parapet on the downhill side of the street, split at the cross path.
  [
    "南光台地",
    "rail",
    [
      [-484, -17],
      [-440, -23],
    ],
  ],
  [
    "南光台地",
    "rail",
    [
      [-420, -26.15],
      [-407, -27.9],
      [-383, -31.5],
    ],
  ],
  // Shijing and Furong share a terraced hillside. The road cuts and the inner yard are separate structures.
  [
    "石井路堑",
    "bank",
    [
      [-375.1, -51.8],
      [-350.65, -30.12],
    ],
  ],
  [
    "石井路堑",
    "bank",
    [
      [-340.3, -22.34],
      [-327.87, -13.56],
      [-307.17, 1.78],
      [-295.61, 15.28],
    ],
  ],
  [
    "南光路堑",
    "bank",
    [
      [-369.9, -31.53],
      [-355.05, -18.29],
      [-335.09, -3.56],
      [-315.23, 10.42],
    ],
  ],
  [
    "芙蓉七舍",
    "iron",
    [
      [-337.1, -22.75],
      [-315, -26.1],
      [-312, -26.7],
    ],
  ],
  [
    "石井北院",
    "iron",
    [
      [-321, -55],
      [-284, -62],
      [-251, -68],
      [-224, -73],
      [-210, -75.2],
    ],
  ],
  [
    "石井北院",
    "iron",
    [
      [-202.25, -76.4],
      [-185, -79.7],
      [-174, -81.6],
      [-153, -84.5],
    ],
  ],
  [
    "石井西院",
    "iron",
    [
      [-311.4, -5.1],
      [-312, -26.7],
      [-308, -31],
      [-307, -35],
    ],
  ],
  [
    "石井南院",
    "iron",
    [
      [-292.5, 16.7],
      [-273, 13.3],
      [-255, 10.55],
      [-243, 8.7],
      [-241, 10.5],
      [-238, 28.6],
    ],
  ],
  [
    // 6 is on a separate terrace south of the long 4–5 roof. Turn
    // around that terrace, leaving the stepped alley in the courtyard.
    "石井东院",
    "iron",
    [
      [-116.6, 36.5],
      [-121.5, 16.3],
      [-126.4, -36],
      [-133.15, -86],
      [-153, -84.5],
    ],
  ],
  [
    "石井南院",
    "iron",
    [
      [-238, 28.6],
      [-226, 30],
      [-195, 26],
      [-181, 25.6],
      [-178.6, 46.1],
      [-153, 42.3],
      [-142, 40.5],
    ],
  ],
  [
    "石井南院",
    "iron",
    [
      [-135, 39.4],
      [-116.6, 36.5],
    ],
  ],
  // Two faces along the lane west of the three New Area dormitories. The apartment side
  // has a higher bank and the opposite face carries a lighter fence.
  [
    "海滨西坡",
    "rock",
    [
      [135, 201],
      [142.5, 183.5],
      [151, 163.7],
      [153.5, 158],
    ],
  ],
  [
    "海滨西坡",
    "bank",
    [
      [127, 190],
      [133, 176.3],
      [141.7, 155.9],
    ],
  ],
  [
    "海滨北坡",
    "rock",
    [
      [174.3, 145.1],
      [186, 142.9],
      [207, 139.5],
      [216.6, 137.9],
    ],
  ],
  [
    "海滨北坡",
    "rock",
    [
      [225, 137.5],
      [264, 136.9],
    ],
  ],
  [
    "海滨中坡",
    "rock",
    [
      [213, 160.1],
      [211, 168.3],
      [204.95, 188.4],
    ],
  ],
  [
    "海滨中坡",
    "rock",
    [
      [200.25, 201.25],
      [201.66, 196.3],
    ],
  ],
  [
    "海滨东区南坡",
    "rock",
    [
      [356.5, 193],
      [374, 193],
    ],
  ],
  // The bank opposite the dining room ends before the uphill turn.
  [
    "海滨路",
    "rock",
    [
      [150, 206.3],
      [182, 210.3],
      [194.6, 212.4],
    ],
  ],
  // Furong 8 and 9 are the row across the lane from 6 and 11.
  // There is a separate rail alongside the stairs off the main street.
  [
    "芙蓉八舍",
    "iron",
    [
      [-300.9, -86.76],
      [-276.5, -90.88],
      [-271.5, -91.2],
    ],
  ],
  [
    "芙蓉十一舍",
    "iron",
    [
      [-242, -99],
      [-216, -105],
    ],
  ],
  // Two banks along the Baicheng bend. Side streets and the footpath
  // beside the west retaining wall interrupt the railings.
  [
    "白城坡西",
    "bank",
    [
      [-308.4, 23],
      [-306, 41.6],
      [-304.5, 55.4],
    ],
  ],
  [
    "白城坡东",
    "bank",
    [
      [-292, 25.2],
      [-290, 36],
    ],
  ],
  [
    "白城坡东",
    "bank",
    [
      [-289.0, 49.25],
      [-288.3, 61.9],
    ],
  ],
  [
    "白城坡东",
    "bank",
    [
      [-282.2, 78.7],
      [-281.2, 86.7],
    ],
  ],
  [
    "白城南段",
    "lime",
    [
      [-279.8, 92],
      [-279.4, 98.9],
      [-276.2, 132.2],
      [-275.7, 135.6],
    ],
  ],
  // The university bird view shows a separate line returning from Haibin
  // Middle Road behind the dining room. Leave the plaza and steps open.
  [
    "海滨餐厅北坡",
    "rock",
    [
      [167.4, 219.08],
      [176.3, 220.2],
      [181.1, 220.8],
    ],
  ],
  [
    "海滨中路东侧",
    "iron",
    [
      [109.75, 304.4],
      [114.87, 291.2],
      [121.12, 275.4],
      [127.88, 258.4],
      [134.6, 242.5],
    ],
  ],
  [
    "海滨餐厅后院",
    "iron",
    [
      [134.6, 242.5],
      [144.5, 242],
      [169.2, 244.2],
      [182, 247.8],
      [198.5, 248],
      [198.5, 227.5],
    ],
  ],
  // Opposite banks below the East 07 terrace. The low fence at 04 ends
  // before the corner. The last pair follow the lanes at 24 and 30.
  [
    "海滨东区七号西坡",
    "rock",
    [
      [358.85, 204.86],
      [358.61, 219.65],
      [359.25, 221.35],
      [363, 221.64],
    ],
  ],
  [
    "海滨东区四号东坡",
    "ledge",
    [
      [346.85, 203.5],
      [346.73, 215],
      [346.7, 220.1],
    ],
  ],
  [
    "海滨东区二十四号",
    "rock",
    [
      [614.9, 220.63],
      [632, 220.45],
      [651.4, 220.16],
      [654.25, 219.8],
      [654.21, 211],
    ],
  ],
  [
    "海滨东区三十号",
    "rock",
    [
      [666, 208.1],
      [666, 217.85],
      [666.1, 219.17],
      [667.9, 219.5],
      [676.35, 219.74],
      [694.7, 219.46],
    ],
  ],
  [streetBank, "bank", [[993, -302], [1003, -304.6], bankTurn]],
];

// The public street and the village beyond it lie east of the apartment
// railings. The fork, the path into campus and the bus stop stay clear.
// Local u faces uphill along the gateway. Keep the curb return aligned
// with the two end piers when the heading is adjusted.
function gateEnd(u: number): [number, number] {
  const { x, z, yaw } = apartmentGate;
  return [x + u * Math.cos(yaw), z - u * Math.sin(yaw)];
}
export const apartmentStreet: Outline = [
  [1153.9, -215.4],
  [1160.7, -243],
  [1168.5, -276],
  [1176, -309],
  [1184.4, -348],
  gateEnd(-9.5),
  gateEnd(9.5),
];

// Already rendered with the garden in the walking scene. Expose the same
// 24 short runs to the atlas and the color viewer without a second collider.
export function arcadeRails() {
  const lines: ResidenceEdge[] = [];
  for (const [index, [x, z, yaw, width, depth]] of furongHouses.entries()) {
    const { spans, z: v } = gardenRail(index + 1, width, depth / 2);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const side of [-1, 1]) {
      const point = (u: number): [number, number] => [
        x + c * u * side + s * v,
        z - s * u * side + c * v,
      ];
      for (const [a, b] of spans)
        lines.push(["芙蓉" + (index + 1) + "连廊", "garden", [point(a), point(b)]]);
    }
  }
  return lines;
}
