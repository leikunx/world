// Campus z19 mosaic rectified with capture.ts. Scene metres, north is -Z.
// Keep the park boundary separate from the shoreline. Some water is outside it.
export type Point = [number, number];
export const shores: Point[][] = [
  [
    [-78, -870],
    [-73, -875],
    [-64, -872],
    [-69, -846],
    [-67, -820],
    [-59, -808],
    [-51, -811],
    [-39, -838],
    [-26, -865],
    [-11, -896],
    [-5, -908],
    [-2, -903],
    [-7, -883],
    [-15, -858],
    [-17, -845],
    [-27, -832],
    [-51, -803],
    [-47, -787],
    [-31, -766],
    [-13, -762],
    [20, -752],
    [51, -738],
    [76, -734],
    [89, -744],
    [92, -769],
    [90, -790],
    [110, -787],
    [137, -775],
    [160, -756],
    [160, -693],
    [150, -679],
    [138, -671],
    [106, -671],
    [72, -672],
    [49, -677],
    [22, -697],
    [-6, -714],
    [-41, -715],
    [-63, -729],
    [-63, -760],
    [-62, -786],
    [-78, -807],
    [-81, -826],
    [-75, -841],
  ],
  [
    [79, -814],
    [81, -879],
    [95, -934],
    [100, -960],
    [124, -977],
    [143, -986],
    [157, -994],
    [157, -788],
    [135, -795],
    [105, -803],
  ],
  [
    [184, -1034],
    [195, -1075],
    [205, -1077],
    [213, -1045],
    [228, -1016],
    [228, -986],
    [199, -960],
    [183, -948],
  ],
  [
    [86, -1066],
    [91, -1058],
    [91, -1032],
    [94, -1018],
    [93, -1007],
    [98, -998],
    [90, -988],
    [76, -977],
    [80, -965],
    [63, -964],
    [54, -972],
    [60, -984],
    [83, -996],
    [84, -1004],
    [81, -1028],
  ],
];
// The campus plan and Amap both show the headwater north of the ring.
shores.push(
  [
    [-42, -1241],
    [-29, -1241],
    [-23, -1215],
    [-6, -1204],
    [27, -1200],
    [57, -1194],
    [80, -1187],
    [86, -1164],
    [77, -1164],
    [74, -1180],
    [52, -1185],
    [24, -1190],
    [-8, -1193],
    [-28, -1205],
    [-38, -1220],
  ],
  [
    [77, -1147],
    [86, -1147],
    [84, -1126],
    [88, -1106],
    [87, -1091],
    [81, -1091],
    [78, -1104],
    [76, -1125],
  ],
);
export const lingyunFork: Point = [-132, -1098];
// The peninsula path continues onto the east causeway. Separate links share junctions.
export const walks: Point[][] = [
  [
    lingyunFork,
    [-129, -1126],
    [-122, -1154],
    [-109, -1176],
    [-90, -1193],
    [-74, -1199],
    [-54, -1194],
    [-15, -1171],
    [21, -1157],
    [48, -1150],
    [99, -1156],
    [102, -1135],
    [119, -1110],
    [123, -1090],
    [114, -1054],
    [109, -1018],
    [96, -978],
    [81, -939],
  ],
  [
    lingyunFork,
    [-101, -1110],
    [-56, -1108],
    [-26, -1111],
    [3, -1112],
    [17, -1108],
    [32, -1094],
    [37, -1079],
    [37, -1045],
    [44, -1024],
    [44, -1009],
    [40, -978],
    [36, -968],
  ],
  [
    lingyunFork,
    [-131, -1066],
    [-123, -1052],
    [-96, -1016],
    [-68, -995],
    [-38, -980],
    [-10, -973],
    [17, -974],
    [36, -968],
    [61, -946],
    [81, -939],
    [77, -910],
    [60, -879],
    [55, -843],
    [68, -813],
    [71, -798],
    [70, -776],
    [58, -758],
  ],
  [
    [71, -798],
    [98, -797],
    [126, -785],
    [149, -775],
    [173, -770],
  ],
  [
    [99, -1156],
    [104, -1178],
    [123, -1191],
  ],
  [
    [-131, -1066],
    [-141, -1055],
  ],
  [
    [-178, -1099],
    [-184, -1112],
    [-156, -1150],
    [-122, -1154],
  ],
  [
    [-92, -673],
    [-89, -722],
    [-93, -776],
    [-95, -815],
    [-95, -849],
    [-96, -868],
    [-91, -883],
    [-73, -914],
    [-66, -952],
    [-53, -987],
    [-38, -980],
  ],
  [[-178, -1099], [-147, -1100], lingyunFork],
  [
    [-10, -973],
    [-6, -949],
    [10, -935],
    [33, -924],
    [41, -909],
    [38, -882],
    [18, -843],
    [7, -816],
    [16, -787],
    [37, -769],
    [58, -758],
  ],
  [
    [102, -1135],
    [127, -1138],
    [146, -1123],
    [153, -1095],
    [151, -1053],
    [147, -1030],
    [128, -1005],
    [96, -978],
  ],
  [
    [-54, -1194],
    [-57, -1177],
    [-44, -1165],
    [-12, -1156],
    [21, -1157],
  ],
  [
    [-96, -1016],
    [-83, -1038],
    [-82, -1067],
  ],
];
export const entrance: Point = [lingyunFork[0] - 11, lingyunFork[1] - 11];
export const entranceYaw=-.86;
export const apron={halfWidth:10,near:2.55,far:11};
function contains(poly: Point[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[j],
      [c, d] = poly[i];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) hit = !hit;
  }
  return hit;
}
export function inGardenWater(x: number, z: number) {
  return x >= -82 && x <= 228 && z >= -1250 && z <= -654 && shores.some((p) => contains(p, x, z));
}
function distance(points: number[][], x: number, z: number) {
  let best = Infinity;
  for (let j = 1; j < points.length; j++) {
    const [a, b] = points[j - 1],
      dx = points[j][0] - a,
      dz = points[j][1] - b;
    const t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a - t * dx, z - b - t * dz));
  }
  return best;
}
export function onGardenPath(x: number, z: number, margin = 0) {
  const dx=x-entrance[0],dz=z-entrance[1],c=Math.cos(entranceYaw),s=Math.sin(entranceYaw);
  const forward=dx*s+dz*c;
  if(Math.abs(dx*c-dz*s)<apron.halfWidth+margin &&
     forward>apron.near-margin && forward<apron.far+margin)return true;
  return walks.some((p, i) => distance(p, x, z) < (i === 6 ? 3.6 : i === 3 ? 2.2 : 1.9) + margin);
}

// Approximate water levels from the surrounding DEM. The narrow northern pool
// sits upstream of the main lake and is separated by a wooded bank.
export const waterLevels = [21, 21, 23, 24, 32, 28];
const rings = shores.map((poly) => [...poly, poly[0]]);
export function waterDatum(x: number, z: number) {
  if (x < -92 || x > 238 || z < -1252 || z > -660) return;
  for (let i = 0; i < rings.length; i++)
    if (contains(shores[i], x, z) || distance(rings[i], x, z) <= 7.1) return waterLevels[i];
}
