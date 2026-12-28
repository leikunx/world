import { archAxis, teachingPoint, teachingSite } from "./zengcuoan-plan";

// Dimensions and orientation are local estimates from the campus illustration,
// ground views and mapped access road, not a cadastral survey. East is +x.
export type Block = [number, number, number, number, number]; // centre x/z, heading, width, depth

// Three stair enclosures about 19 m apart in the aerial. The first and
// last occupy the original E01 and W01 lots. Keep the fixed roof sample
// (642,187) inside the corrected outline, independent of the new centre.
export const eastTwentyFive: Block = [655.1, 187.05, -0.014, 58.2, 11];

export const masterResidences: Block[] = [
  [892, -270, 0.644, 58, 16],
  [960, -322, 0.644, 58, 16],
  [961, -211, 0.644 + Math.PI, 58, 16],
  [1028, -257, 0.644 + Math.PI, 58, 16],
  [856, -396, 0.18, 55, 15],
  [923, -414, 0.18, 55, 15],
  [994, -424, 0.18, 55, 15],
  [1070, -365, -0.84, 52, 16],
  [1037, -146, -0.55, 53, 16],
  [1137, -221, -0.84 + Math.PI, 58, 16],
  [1192, -264, -0.84 + Math.PI, 55, 16],
  [841, -449, 0.2, 53, 16],
  [933, -467, 0.2, 54, 16],
  [1008, -481, 0.2, 54, 16],
  [772, -432, 0.18, 46, 14],
  [738, -362, 0.18, 40, 14],
  [1090, -100, -0.49, 54, 16],
];
export const masterStaff: Block[] = [
  [1090, -559, 0.12, 48, 21],
  [1165, -569, 0.12, 53, 23],
  [1217, -480, -1.38, 50, 22],
  [1112, -451, -0.1, 48, 21],
  [1032, -529, 1.32, 42, 21],
  [1200, -677, 0.12, 50, 22],
];
// The master placements identify the archived mesh batches. Rotate each
// building about its own foundation in both playable and color views.
// The index identifies the source mesh. A court may have two facing
// wings. Each row begins with its public number, then the centre and yaw.
const studentSites: [number, number, number, number][] = [
  [6, 1161, -515, Math.PI + 0.535],
  [6, 1143, -545, 0.535],
  [7, 1178, -487, 0.535],
  [7, 1190, -464, Math.PI + 0.535],
  [9, 1268, -549, 0.535],
  [9, 1285, -521, Math.PI + 0.535],
  [10, 1231, -597, 0.535],
  [10, 1247, -569, Math.PI + 0.535],
  [8, 1203, -426, 0.53],
  [15, 1134, -709, 0.535],
  [16, 1116, -429, 0.535],
  [16, 1127, -405, Math.PI + 0.535],
  [17, 1086, -475, 0.535],
  [17, 1104, -451, Math.PI + 0.535],
  [12, 1202, -635, 0.535],
  [11, 1140, -618, 0.535],
  [13, 1103, -664, 0.535],
];
export const residencePlan: Block[] = masterResidences.map(([, , , w, d], i) => {
  const [, x, z, yaw] = studentSites[i]!;
  return [x, z, yaw, w, d];
});
// The detailed vented gables belong to master lots 2–7. Keep the download
// range tied to exactly those foundations when the plan changes.
export const gableWings = residencePlan.slice(1, 7);

// Shorter wings follow the two stepped terraces west of the switchback.
// The shopfront at 8 and the upper returns are estimated from the roof rows.
const shortSites: [number, ...Block][] = [
  [1, 952.3, -529.7, 0.742, 36, 12],
  [1, 971.8, -505.7, Math.PI + 0.742, 34, 12],
  [2, 984.7, -565.7, 1.145, 33, 12],
  [2, 1012.0, -552.3, Math.PI + 1.145, 33, 12],
  [3, 993.7, -485.5, 0.742, 34, 12],
  [3, 1015.0, -464.0, Math.PI + 0.742, 36, 12],
  [4, 1037.7, -536.3, 1.145, 33, 12],
  [4, 1067.0, -524.3, Math.PI + 1.145, 33, 12],
  [5, 1034.3, -441.2, 0.742, 34, 12],
  [5, 1053.5, -422, Math.PI + 0.742, 34, 12],
  [8, 1216, -405, Math.PI + 0.53, 41, 11],
  [13, 1126, -640, Math.PI + 0.535, 40, 12],
  [14, 1166, -683, 0.535, 33, 12],
  [14, 1183, -659, Math.PI + 0.535, 38, 12],
  [18, 1319, -496, 0.746, 41, 13],
];
export const shortWings: Block[] = shortSites.map(([, ...block]) => block);
export const apartmentWings = [...residencePlan, ...shortWings];
export const apartmentNumbers = [...studentSites, ...shortSites].map(([n]) => n);

// The 2015 housing report shows seven storeys facing a connected court.
// Four of the archive batches have eight storeys and must be redrawn.
export const isHaiyun2015 = (number: number) => number === 16 || number === 17;
export const haiyun2015Height = 7 * 3.22;

// Direction is a game label for the two facing wings of a single court.
export function apartmentWing(index: number) {
  const n = apartmentNumbers[index]!;
  if (apartmentNumbers.indexOf(n) === apartmentNumbers.lastIndexOf(n)) return "";
  return apartmentWings[index]![2] < Math.PI ? "北翼" : "南翼";
}

// The tall residential blocks are beside the eastern tunnel approach.
// Model 6 is across the street, in the separate second phase.
const staffSites: [number, number, number][] = [
  [846, -404, 0.2],
  [824, -361, 0.2],
  [842, -327, 0.19],
  [919, -332, 0.19],
  [931, -297, 0.52],
  [1013, -254, 0.18],
];
export const staffPlan: Block[] = masterStaff.map(([, , , w, d], i) => [...staffSites[i]!, w, d]);
// Independent blocks visible on World Imagery 18/112708–11/217075–78.
// N01–06 are the six existing Blender batches. Never renumber those,
// or assign street numbers from the roof positions. Additional rows
// follow the terraced drives. Heights are estimates, not surveyed floors.
export const terraceTowers: Block[] = [
  [894, -370, 0.16, 32, 15],
  [849, -285, 0.2, 45, 16],
  [858, -239, 0.489, 51, 16],
  [1025, -203.5, 0.158, 59, 16],
  [1090, -175, 0.255, 44, 15],
  [1047, -143, 0.24, 28, 16],
  [808, -417, 0.22, 13, 14],
];
export const northHousing = [...staffPlan, ...terraceTowers];
export function secondPhase(index: number) {
  return index === 5 || (index >= 9 && index <= 11);
}
export function northFloors(index: number) {
  return index < staffPlan.length
    ? 13 + (index % 3)
    : [16, 17, 17, 22, 22, 22, 15][index - staffPlan.length]!;
}
export const northGate = { x: 902, z: -249.5, yaw: 0.645 };
export const northMaster = { x: 1167.5, z: -415.1, yaw: 0.53 };
// University areas 390040 and 390043. The archives contain exterior
// batches while the furniture and room collisions use local coordinates.
export const diningCourts = [
  { name: "学生公寓第一餐厅", x: 1067, z: -355, sourceX: 803, sourceZ: -330 },
  { name: "学生公寓第二餐厅", x: 1271, z: -456, sourceX: 1154, sourceZ: -342 },
] as const;

// Campus polygon 392915 and the tree-lined bend on way 127162568.
// The street entrance, the western gate and the teaching block are
// separate landmarks. The two street entrances retain their own axes.
export const apartmentGate = { x: 1181, z: -368, yaw: 1.84 };
export const masterHall = { x: 1111, z: -138, yaw: -0.82 };
// The western entrance looks over the tree-lined road from the tunnel.
export const westGate = { x: 1110.2, z: -229.6, yaw: -0.754 };
export const westMaster = { x: 856, z: -197, yaw: 0.65 - Math.PI / 2 };
// The relief pad and the unmodified archive's transform still describe
// the old forecourt. Keep this fixed when placing the replacement frontage.
export const westCourt = {
  x: westGate.x - 13.3 * Math.sin(westGate.yaw),
  z: westGate.z - 13.3 * Math.cos(westGate.yaw),
  yaw: westGate.yaw,
};

// Two projecting cylinders at the south edge of the long orange roof,
// east of the rounded library. Keep the teaching rooms and both arms
// of the ground-floor colonnade accessible behind the arch.
export const apartmentHall = { ...teachingPoint(archAxis, 14.1), yaw: teachingSite[2] };

// South end of the east shelter, checked against the transit platform in
// haiyun-campus-gate.test.ts. Walking and stamp prompts use it before bus routes load.
export const stationSouthApron = { x: 974.223, z: 468.244 };

// The teaching precinct is west of way 127162296. Crosswalk, gate and
// foyer run east to west, approximately 7.6 degrees south of east looking out.
// See data/survey/haiyun-gate/ for the image and road cross-check.
export const teachingGate = { x: 952, z: 475, yaw: Math.PI / 2 - 0.133 };
export const academics: Block[] = [
  [847, 395, -0.09, 53, 40],
  // The inscribed gable is the east end of the three south wings.
  [906, 486, Math.PI / 2 - 0.21, 20, 30],
  [873, 479, Math.PI / 2 - 0.21, 20, 30],
  [840, 472, Math.PI / 2 - 0.21, 20, 30],
  [908, 429, -0.09, 54, 38],
  [778, 400, -0.043, 53, 32],
];
export const eastPaths: [number, number][][] = [
  // Both housing drives meet way 127162237. The student drive and
  // the west switchback meet at the first dining hall.
  [
    [965, -281.6],
    [972, -272.27],
    [978, -260],
    [982, -236],
    [1010, -226],
    [1042, -226],
    [1067, -217],
    [1085, -198],
    [1076, -190],
    [1014, -162],
    [974, -147],
  ],
  [
    [909.21, -239.91],
    [901.4, -250.3],
    [888.17, -267.88],
    [880, -295],
    [880, -323],
    [879, -343],
    [866, -351],
    [859, -371],
    [851, -384],
    [810, -378],
  ],
  [
    [1066.9, -260.5],
    [1073.25, -264.05],
    [1072, -270],
    [1053, -294],
    [1047, -312],
    [1039, -323],
    [1038, -354],
    [1040, -375],
    [1102, -376],
    [1134, -377],
    [1168.1, -387.8],
  ],
  [
    [894, -132],
    [946, -109],
    [990, -64],
    [950, -5],
    [893, 5],
  ],
  [
    [968.3, 476.9],
    [952, 475],
    [943, 473.8],
    [936, 462],
    [924, 458],
    [894, 453],
    [859, 444],
    [809, 432],
    [713, 431],
  ],
  [
    [717, 225],
    [735, 282],
    [798, 337],
    [869, 348],
    [940, 337],
    [973, 310],
  ],
  [
    [809, 432],
    [809, 387],
    [816, 342],
  ],
  [
    [873, 448],
    // Keep the bend between the two laboratory wings clear of the
    // projecting north-east corner of building 451482426.
    [878, 399],
    [884.5, 381],
    [888, 346],
  ],
  [
    [1102, -376],
    [1076, -384],
    [1058, -390],
    [1081, -423],
    [1063, -449],
    [1025, -489],
    [990, -522],
    [983, -540],
    [1011, -523],
    [1057, -494],
    [1105, -517],
  ],
];
export function blockOutline([x, z, r, w, d]: Block): [number, number][] {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [
    x + (a! * w * Math.cos(r) + b! * d * Math.sin(r)) / 2,
    z + (b! * d * Math.cos(r) - a! * w * Math.sin(r)) / 2,
  ]);
}
export const coastalHousing: Block[] = [
  [16, 196, 0.03, 37, 13],
  [70, 194, 0.03, 37, 13],
  [124, 190, 0.03, 37, 13],
  [13, 144, 0.03, 37, 13],
  [68, 142, 0.03, 37, 13],
  [121, 137, 0.03, 37, 13],
  [-66, 160, -0.12, 36, 13],
  [-62, 115, -0.12, 36, 13],
];

// The smaller courts on the hill have open ends facing the lane. Pick the
// return at the opposite end from the aerial roof ridge. Single bars and
// the two separated wings of 13 have no continuous transverse roof.
// Both ends of 16 and 17 have transverse roofs. The eastern returns
// are broader, with a recessed gap to the ends of the balcony walls.
const returns: [number, -1 | 1][] = [
  [1, -1],
  [2, 1],
  [3, -1],
  [4, 1],
  [5, -1],
  [6, 1],
  [7, 1],
  [8, 1],
  [9, 1],
  [10, 1],
  [14, 1],
  [16, -1],
  [16, 1],
  [17, -1],
  [17, 1],
];

export const galleries = returns.map(([number, sign]) => {
  const pair = apartmentWings.filter((_, i) => apartmentNumbers[i] === number);
  const [a, b] = pair[0]![2] < Math.PI ? pair : [pair[1]!, pair[0]!];
  const [x, z, t, w, d] = a!;
  const cs = Math.cos(t),
    sn = Math.sin(t);
  const u = (b![0] - x) * cs - (b![1] - z) * sn,
    v = (b![0] - x) * sn + (b![1] - z) * cs;
  const width = isHaiyun2015(number) ? (sign === 1 ? 6.4 : 4.2) : 3.3;
  const inset = isHaiyun2015(number) ? (sign === 1 ? 3.1 : 7.35) : 1.65;
  const side =
    sign === 1
      ? Math.min(w / 2, u + b![3] / 2) - inset - width / 2
      : Math.max(-w / 2, u - b![3] / 2) + inset + width / 2;
  const start = d / 2,
    end = v - b![4] / 2,
    mid = (start + end) / 2;
  const lot: Block = [x + cs * side + sn * mid, z - sn * side + cs * mid, t, width, end - start];
  return { number, sign, lot, origin: a! };
});

// Lay each paired court once, in the north wing’s frame. The two
// foundations can differ in width and can be slightly staggered.
export const pavedCourts = galleries.flatMap(({ number, sign, lot, origin }) => {
  if (sign > 0 || !isHaiyun2015(number)) return [];
  const [x, z, t, w, d] = origin,
    depth = lot[4];
  const width = w + 0.48;
  const mid = (d + depth) / 2;
  const court: Block = [x + Math.sin(t) * mid, z + Math.cos(t) * mid, t, width, depth];
  return [court];
});

export function shortFloors(number: number) {
  return number === 8 || number === 18 ? 5 : number <= 5 ? 6 : 7;
}
