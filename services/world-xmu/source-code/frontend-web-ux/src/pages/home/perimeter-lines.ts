import { shoreJamb, shoreToe } from "./haibin-bank";
import { lawLip } from "./law-bank";
import { apartmentStreet, bankTurn, streetBank } from "./residence-lines";
import { westGate, northGate } from "./east-plan";

// Tag the actual vertices. Both adjacent spans can cover an older save.
// Reuse the same mark after splitting long spans at a gateway or a slope.
const changes = new Set<[number, number]>();
function moved(x: number, z: number): [number, number] {
  const point: [number, number] = [x, z];
  changes.add(point);
  return point;
}
export function revisedSpan(a: [number, number], b: [number, number]) {
  return changes.has(a) || changes.has(b);
}

// Mark the span *ending* at each vertex. A seaward façade replaces
// the fence there. Do not infer the finish again from its midpoint.
export interface ShoreFront {
  name: string;
  finish: "foot" | "wicket" | "seaside" | "barrier" | "ochre" | "planted";
}
export const shoreFronts = new Map<[number, number], ShoreFront>();
function shore(x: number, z: number, finish: ShoreFront["finish"], name: string) {
  const end: [number, number] = [x, z];
  shoreFronts.set(end, { name, finish });
  return end;
}

function jamb(g: typeof northGate, u: number, v = 0) {
  return moved(
    g.x + u * Math.cos(g.yaw) + v * Math.sin(g.yaw),
    g.z - u * Math.sin(g.yaw) + v * Math.cos(g.yaw),
  );
}

// The planted strip between the eastern housing row and the teaching
// grounds has a single inferred divider. Keep its reverse in the district
// query only. Drawing both land-use outlines produced parallel fences
// just one metre apart, meeting at the same northern post.
const eastDivider: [number, number][] = [moved(711.3, 301), [710, 284], [710, 247], [711, 240]];

// Game metres, east X / south Z. See data/survey/gates/perimeter.json.
// Open chains meet at shared vertices. Teaching garden ends abut its two built-in walls.
// OSM contributors, ODbL. Inferred alignments are approximate, including all hillside runs.
type District = "思明" | "海滨" | "海韵" | "教工区一期" | "教工区二期" | "学生公寓";
export const perimeterLines: {
  district: District;
  name: string;
  points: [number, number][];
  source: string;
}[] = [
  {
    district: "思明",
    name: "思明西南段",
    source: "OSM 154986493、129281220，校图群贤至白城",
    points: [
      [-1104.8, -581.9],
      [-1138.1, -561.4],
      [-1143.1, -557.3],
      [-1145.4, -549.8],
      [-1148.1, -542.2],
      [-1149.6, -531.6],
      [-1153.0, -510.3],
      [-1148.5, -508.1],
      [-1145.7, -503.3],
      [-1152.1, -386.5],
      [-1160.8, -368.3],
      [-1164.0, -353.4],
      [-1160.0, -348.8],
      [-1157.4, -342.6],
      [-1157.5, -336.3],
      [-1153.33, -323.47],
      [-1168.27, -292.93],
      [-1178.3, -290.4],
      [-1180.8, -286.6],
      [-1183.5, -283.1],
      [-1186.8, -271],
      [-1199, -248],
      [-1218.8, -212.4],
      [-1227.6, -196.6],
      [-1256.8, -154],
      [-1267.5, -136.3],
      [-1266.8, -126.7],
      [-1257.2, -118.5],
      [-1124.1, -32.6],
      [-1120.4, -32.9],
      [-1116.9, -35.1],
      [-1103.86, -35.68],
      [-1063.14, -16.52],
      [-1060.8, -10.8],
      [-1062.7, -6.8],
      [-1053.5, -2.0],
      [-1057.0, 5.1],
      [-1054.2, 8.0],
      [-1011.8, 24.6],
      [-1010.39, 38.21],
      [-994.61, 48.79],
      [-985.0, 50.5],
      [-935.5, 103.6],
      [-921, 109],
      [-901, 114.5],
      [-686, 153.5],
      [-674.1, 154],
      [-644, 152.3],
      [-598, 140.8],
      [-575.5, 137],
      [-560.8, 137],
      [-539.9, 138.5],
      [-515, 142],
      [-492, 145],
      [-454, 147],
      [-411, 143],
      [-380, 147],
      [-350, 146],
      [-310, 146],
      [-303, 146],
      [-301.19, 157.03],
      [-265.41, 152.97],
      [-208.5, 147.8],
      [-196.7, 147],
      [-192, 185],
      [-188, 206],
      [-181.5, 218.6],
      [-168, 226.7],
      [-150, 232.5],
      shoreToe,
    ],
  },
  {
    district: "思明",
    name: "思明凌云段",
    source: "OSM 154986493、1240889779、152570613，校图凌云与水库山侧估线",
    points: [
      [209, -58],
      [219, -114],
      [212, -163],
      [199, -210],
      // The nursery's hill-side sheds and the paths between them are
      // east of the access drive. Keep the inferred return outside the roofs.
      [204, -253],
      [204, -296],
      [211, -326],
      [159, -359],
      [116, -348],
      [95, -395],
      [52, -417],
      [27, -511],
      [2, -578],
      // The old inferred straight return cut through both the tees and
      // the fairway. Stay outside the range, inside the road to the hill gate.
      [9, -634],
      [21, -690],
      [15, -732],
      [-35, -779],
      [-69, -813],
      [-124, -828],
      [-153, -842],
      [-161, -835],
      [-181, -817],
      [-196.59, -801.52],
      [-205.81, -810.68],
      [-242, -785],
      // Follow the outside of the climbing yard west of Lingyun Road,
      // then return to the original alignment before the hiking trail.
      [-255, -793],
      [-281, -788],
      [-277, -743],
      [-256.8, -727.576],
      // The earlier estimate passed through the north terraces above
      // Lingyun 9–10. Stay in the forest behind the visible roof rows.
      [-267, -688],
      moved(-286, -668),
      moved(-311, -657),
      moved(-340, -648),
      moved(-363, -635),
      moved(-391, -627),
      [-414.7, -635.3],
      [-422.3, -689.0],
      [-433.8, -744.7],
      moved(-487, -775),
      moved(-537, -798),
      [-584.4, -804],
      [-659.5, -811.5],
      [-688.5, -786.6],
      [-761.3, -625.4],
      [-772.0, -577.9],
      [-757.5, -570.5],
      [-739.8, -562.8],
      [-723.3, -555.6],
      [-734.87, -535.78],
      [-756.73, -484.22],
      [-765, -493],
      [-782, -502],
      [-905, -552],
      [-928.0, -541.4],
      [-978.8, -559.7],
      [-988.3, -571.0],
      [-1000.0, -582.8],
      [-1011.3, -594.5],
      [-1040.8, -594.8],
      [-1077.4, -595.4],
      [-1104.8, -581.9],
    ],
  },
  {
    district: "海滨",
    name: "海滨与东区南段",
    source: "OSM 1585404111、1574868129，海滨及东区校门，名仕御园 1355171984",
    points: [
      shoreToe,
      // Follow the foot of the Baicheng bank, then the stone piers
      // and two banks of housing. The high gate by the dining hall
      // keeps its existing wing walls, separate from these small bays.
      shore(...shoreJamb, "foot", "海滨路堑东脚"),
      shore(-108.82, 252.43, "wicket", "海滨一号西端"),
      shore(-83.6, 257.86, "seaside", "海滨一号临街"),
      shore(-79.27, 259.48, "barrier", "海滨一号东侧巷口"),
      shore(-63.82, 268.23, "seaside", "海滨六号临街"),
      shore(-48.05, 274.09, "ochre", "海滨临街黄楼"),
      shore(-46.03, 274.0, "seaside", "海滨七号西端"),
      shore(-5.31, 287.53, "seaside", "海滨七八号临街"),
      shore(-0.88, 288.92, "barrier", "海滨八九号间巷口"),
      shore(36.25, 300.05, "planted", "海滨九号临街"),
      shore(61.03, 306.58, "planted", "海滨十号临街"),
      shore(86.69, 312.65, "planted", "海滨十八号临街"),
      [111.11, 322.15],
      // Track the campus side of the excavation, not its centre.
      // At the new Law School the lower wall runs behind the parking
      // apron. The older twin courts remain on its north side.
      moved(144.8, 329.45),
      moved(172.24, 334.14),
      ...lawLip.map(([x, z]) => moved(x, z)),
      moved(284.1, 357.44),
      moved(313.4, 361.98),
      moved(349.87, 361.23),
      moved(354.92, 362.04),
      moved(380.85, 379.27),
      moved(393.27, 398.82),
      moved(416.89, 411.73),
      moved(437.42, 420.05),
      moved(456.42, 433.61),
      moved(469.35, 440.06),
      moved(475.55, 441.92),
      moved(491.63, 444.06),
      moved(521.2, 449.23),
      moved(527.52, 454.19),
      moved(531.55, 465.64),
      [530.9, 476.73],
      [554.9, 476.27],
      [555, 461],
      [547.95, 461],
      [547.45, 392],
      [546.9, 332],
      [546.8, 301],
      ...eastDivider,
    ],
  },
  {
    district: "海滨",
    name: "海滨北段",
    source: "OSM 1585404111、127162282，东区北侧林带与凌云隧道外侧估线",
    points: [
      [716, 185],
      [708, 188],
      // Leave room for the lane returning behind the three stair cores of
      // East 25. The canopy conceals the exact turn at the forest edge.
      moved(692, 174.4),
      moved(619, 171.2),
      // A stone face with green mesh borders the wooded side of the
      // lane behind 11–21. Use one shared edge, clear of both roads.
      moved(605, 195.65),
      moved(400, 196.8),
      [383, 145],
      [365, 133],
      [313, 129],
      [293, 117],
      [276, 81],
      [230, 52],
      [195, 32],
      [183, 8],
      [187, -20],
      [209, -58],
    ],
  },
  {
    district: "海韵",
    name: "海韵教学园南段",
    source: "OSM 1574868130 西南界，北端接东区共用边线，东端接已有门廊侧墙",
    points: [
      eastDivider[0]!,
      [710, 326],
      [708, 438],
      [711.6, 523.5],
      [939, 568.5],
      [941.7, 559],
      [943.9, 535.46],
    ],
  },
  {
    district: "海韵",
    name: "海韵教学园北段",
    source: "OSM 1574868130、479151595 及北侧航片新楼估线",
    points: [
      [956.91, 438.33],
      [961, 402],
      // The eastern boundary follows the street to the film school's
      // curved wing, then turns back along the narrower uphill road.
      // Estimate the bend from the university's December 2026 aerial.
      moved(969, 345),
      moved(978.6, 310),
      moved(981.25, 245),
      moved(964, 208),
      [946, 183],
      // The 2026 site report distinguishes the planted NW frontage
      // from the masonry farther east, behind the film school.
      [801, 184.261],
      [716, 185],
    ],
  },
  // Looking uphill from the tunnel, the stone gate is on the left.
  // The residential compound across the street has a separate frontage.
  {
    district: "教工区一期",
    name: "海韵北区住宅",
    source:
      "2017 曾厝垵北二路街景及北区正门照片。2019 校方报道确认西侧山坡有墙，背坡按 OSM 1587393253 和航片估绘",
    points: [
      moved(849.95, -204.96),
      moved(836, -201.4),
      moved(830, -202),
      moved(816, -206),
      moved(817, -228),
      moved(813, -258),
      moved(802, -293),
      moved(789, -348),
      moved(783, -385),
      moved(796, -435),
      moved(866, -446),
      moved(891, -422),
      moved(913, -397),
      moved(949, -352),
      moved(965, -313),
      moved(966, -302),
      jamb(northGate, 12.21),
      jamb(northGate, -12.21),
      moved(858, -217),
      moved(849.95, -204.96),
    ],
  },
  {
    district: "教工区二期",
    name: "海韵二期南缘",
    source: "住宅区南院，2021 街景与 OSM 479151628 道路北缘",
    points: [
      moved(862.05, -189.04),
      moved(847, -184),
      moved(841, -179),
      moved(836, -169),
      moved(836, -151),
      moved(918, -149),
      moved(930, -133),
      moved(952, -123),
      moved(987, -97),
      moved(1011, -107),
      moved(1032, -111),
      moved(1047, -118),
      moved(1057, -124),
      moved(1068, -136),
      moved(1087, -150),
      moved(1095.31, -154.82),
      moved(1107, -163.1),
      moved(1127, -177.8),
      moved(1136.6, -185.3),
    ],
  },
  {
    district: "教工区二期",
    name: "海韵二期沿街",
    source: "2017 曾厝垵北二路沿街石座铁栏与住宅车道，西南段估绘",
    points: [
      moved(1136.6, -185.3),
      moved(1117, -202),
      moved(1080, -237),
      moved(1043, -271),
      moved(1026, -283),
      moved(1005, -287),
      moved(991, -284),
      moved(963, -263),
      moved(916, -228),
      moved(878, -199),
      moved(862.05, -189.04),
    ],
  },
  // Keep the entire approach to OSM 127162568 clear between the
  // university marker and the shopfront on the uphill side of the bend.
  {
    district: "学生公寓",
    name: "学生公寓东段",
    source: "校图 392915，2021 曾厝垵北路街景、OSM 127162568 西侧树带",
    points: apartmentStreet,
  },
  {
    district: "学生公寓",
    name: "学生公寓与运动场",
    source: "校方示意图、OSM 1587334090、运动场与航片屋顶，树下及沿山墙线估绘",
    points: [
      moved(1188, -395),
      moved(1194, -393),
      moved(1200, -383),
      moved(1225, -398),
      moved(1265, -421),
      moved(1291, -441),
      moved(1356, -514),
      moved(1370.5, -521.8),
      moved(1417.4, -580.93),
      moved(1321.73, -681.22),
      moved(1263.76, -742),
      moved(1198.05, -810.89),
      moved(1138.4, -756.4),
      moved(1145.7, -741.4),
      moved(1103, -714),
      moved(1074, -685),
      moved(1070, -639),
      moved(985, -595),
      moved(966, -590),
      moved(950, -559),
      moved(919, -530),
      moved(922, -504),
      moved(973, -449),
      moved(1017, -402),
      moved(1029, -365),
      moved(1025, -315),
      moved(...bankTurn),
    ],
  },
  {
    district: "学生公寓",
    name: streetBank,
    source: "2017 曾厝垵北二路弯道两向街景中的斜砌石坡，按 OSM 127162237 北侧估绘，端点与归属待核",
    points: [moved(...bankTurn), moved(1055, -281), moved(1068.1, -267.9)],
  },
  // Separate the reading-room opening from the stone-framed west gate.
  // The twin-stair portal stands inside this frontage.
  {
    district: "学生公寓",
    name: "学生公寓分馆路口",
    source: "2017 曾厝垵北二路沿街铁栏，分馆前院与南侧门柱之间",
    points: [moved(1078.4, -260.2), jamb(westGate, -8.9)],
  },
  {
    district: "学生公寓",
    name: "学生公寓南院",
    source: "校图 390034 南侧沿街树带及 2017 路口石柱铁栏，东南转角估绘",
    points: [jamb(westGate, 8.9), moved(1139, -207), moved(1146, -209), apartmentStreet[0]!],
  },
];

// Close the short gaps only for region queries. The two staff phases
// are disjoint, so never join them across the road.
export function districtRing(name: District) {
  const rim = perimeterLines
    .filter((line) => line.district === name)
    .flatMap((line) => line.points);
  return name === "海韵" ? [...eastDivider.slice(1).reverse(), ...rim] : rim;
}

// Extra access points keep mapped service roads and paths usable. These
// are layout estimates and are not names of confirmed university gates.
export const perimeterAccess: {
  name: string;
  x: number;
  z: number;
  yaw: number;
  width: number;
}[] = [
  { name: "后山步道", x: -262.48, z: -705.54, yaw: -1.82304, width: 3.4 },
  { name: "大学路支路", x: -926.45, z: 106.97, yaw: -0.3565, width: 7.8 },
  { name: "白城沿街步道", x: -302.32, z: 150.15, yaw: -1.40815, width: 3.6 },
  { name: "海韵北区西侧步道", x: 842.975, z: -203.18, yaw: Math.atan2(3.56, 13.95), width: 8.8 },
  { name: "海韵二期车道", x: 972.90161, z: -270.42621, yaw: Math.atan2(21, 28), width: 11.2 },
];
