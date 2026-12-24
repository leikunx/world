import { uphillSteps } from "./housing-steps";
import { post, type Campus } from "./campus";
import { shoreFronts } from "./perimeter-lines";
import { blockOutline } from "./east-plan";
import { haibinHomes, haibinLots, homeName, type HaibinHome } from "./haibin-lots";
import { haibinLinks, terraceLanes } from "./haibin-links";
import { GradedPaving } from "./graded-paving";
import { footingLevel } from "./foundation";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

const margins = haibinLots.map(([x, z, a, w, d]) => ({
  x,
  z,
  cos: Math.cos(a),
  sin: Math.sin(a),
  u: w / 2 + 3,
  v: d / 2 + 4.7,
}));
export function nearHaibinHome(x: number, z: number) {
  if (x < -116 || x > 385 || z < 65 || z > 304) return false;
  return margins.some((m) => {
    const u = x - m.x,
      v = z - m.z;
    return Math.abs(u * m.cos - v * m.sin) < m.u && Math.abs(u * m.sin + v * m.cos) < m.v;
  });
}

// One shared kit, no per-building textures or downloads. Floor count and
// elevations are illustrative, as are the colours of the numbered plaques.
const trim = "#eee9dc",
  rail = "#596663",
  stone = "#92897c",
  glazing = ["#48626a", "#42585e", "#506774", "#536469"],
  plaster = ["#e2dfd2", "#e5e3dc", "#e0d2c6", "#dedad1"],
  accents = ["#a5776e", "#ac846e", "#a68577", "#ad7f6d"];

function view(
  x: number,
  z: number,
  h: number,
  u: number,
  v: number,
  y: number,
  fov: number,
  light = 0,
): GuidedScene["views"][number] {
  return [x, terrainHeight(x, z) + h, z, u, terrainHeight(u, v) + y, v, fov, light];
}
export const haibinScene: GuidedScene = {
  id: "haibin-residences",
  name: "海滨小区",
  aliases: ["海滨教工住宅", "海滨住宅区"],
  fitPortrait: true,
  area: "白城 · 海滨",
  building: "海滨教工住宅",
  note: "从海滨校门望向山坡，几排住宅顺着地势向上延伸。近海的长楼与坡上的短楼分列道路两侧，楼号和外观按校图和航片示意。",
  views: [
    view(148, 393, 145, 15, 200, 9, 53),
    view(95.9, 222.1, 1.7, 96.92, 229, 2.65, 56, 3),
    view(-19, 49, 56, 37, 106, 9, 48, 1),
  ],
};

// A simple enamel number plate made from instanced bars. The viewer stands
// on the uphill (-Z) side so both digits and strokes read from that side.
function numberPlate(c: Campus, n: number, z: number) {
  c.box(0, 3.15, z, 1.38, 0.71, 0.08, "#23524f");
  const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  const bars = [
    [0, 1, 1],
    [1, 0.5, 0],
    [1, -0.5, 0],
    [0, -1, 1],
    [-1, -0.5, 0],
    [-1, 0.5, 0],
    [0, 0, 1],
  ] as const;
  for (const [i, digit] of [Math.floor((n % 100) / 10), n % 10].entries()) {
    for (const [j, [x, y, horizontal]] of bars.entries()) {
      // A P prefix distinguishes the two postdoctoral residences.
      const mask = n > 100 && n < 200 && i === 0 ? 115 : masks[digit]!;
      if (!(mask & (1 << j))) continue;
      const offset = 0.213 - i * 0.426;
      c.box(
        offset - x * 0.137,
        3.15 + y * 0.233,
        z - 0.05,
        horizontal ? 0.287 : 0.05,
        horizontal ? 0.048 : 0.217,
        0.026,
        "#fef4d3",
      );
    }
  }
}

// Rebase the entrance on the uphill walk and continue the plinth down to
// the lowest sample around the actual wall. A downhill basement can be a
// full storey tall on the coastal retaining slope.
function ground(c: Campus, u: number, v: number) {
  const p = c.project(u, v);
  return terrainHeight(p.x, p.z);
}
function foundation(c: Campus, w: number, back: number, front: number) {
  const floor = ground(c, 0, back - 0.21) + 0.055;
  const centre = c.project(0, (front + back) / 2);
  const bottom = footingLevel(centre.x, centre.z, w + 0.16, front - back + 0.16, c.axis);
  c.base = floor;
  const low = Math.min(bottom - floor, -0.14);
  c.box(0, (low + 0.13) / 2, (front + back) / 2, w + 0.16, 0.13 - low, front - back + 0.16, stone);
  c.box(0, 0.13, (front + back) / 2, w + 0.27, 0.21, front - back + 0.28, trim);
  if (low < -1.68) {
    for (let i = 0; i < Math.floor(w / 3.5); i++) {
      const x = w * ((i + 0.5) / Math.floor(w / 3.5) - 0.5);
      const drop = floor - ground(c, x, front);
      if (drop > 1.55) c.box(x, -0.81, front + 0.117, 1.51, 0.64, 0.11, rail);
      if (drop > 3.65) c.box(x, -2.56, front + 0.117, 1.51, 1.12, 0.11, rail);
    }
  }
  return low;
}

function facade(
  c: Campus,
  n: number,
  w: number,
  back: number,
  front: number,
  wall: string,
  accent: string,
) {
  const wide = w > 25;
  const count = wide ? 4 : 2;
  const pitch = (w - 0.62) / count;
  const height = 18.54;
  const pane = glazing[n % glazing.length]!;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    const balcony = (i + n) % 2 === 0 || wide;
    const width = pitch - 0.62;
    // A recessed strip, interrupted by floor slabs and the vertical returns.
    c.box(x, height / 2, front + 0.046, width, height - 1.18, 0.134, pane);
    c.box(
      x,
      height / 2,
      back - 0.046,
      width - 0.49,
      height - 1.26,
      0.134,
      glazing[(n + i) % glazing.length]!,
    );
    for (const s of [-1, 1]) {
      c.box(x + s * width * 0.33, height / 2, front + 0.14, 0.134, height - 0.96, 0.13, trim);
      if (c.high)
        c.box(x + s * width * 0.257, height / 2, back - 0.13, 0.116, height - 0.96, 0.11, trim);
    }
    c.box(x, height / 2, front + 0.13, 0.15, height - 1, 0.1, wall);
    c.box(x, height / 2, back - 0.142, 0.205, height - 0.89, 0.16, wall);
    for (let j = 0; j < 6; j++) {
      const y = j * 3.09;
      c.box(x, y + 0.51, front + 0.187, pitch - 0.3, 1.05, 0.24, wall);
      c.box(x, y + 0.54, back - 0.188, pitch - 0.29, 1.13, 0.161, wall);
      if (c.high) c.box(x, y + 2.32, front + 0.146, width, 0.074, 0.082, rail);
      if (balcony && j > 0) {
        c.box(x, y + 0.14, front + 0.624, width + 0.22, 0.18, 1.32, trim);
        c.box(x, y + 0.56, front + 1.17, width + 0.17, 0.75, 0.141, accent);
        c.box(x, y + 1.09, front + 1.17, width + 0.21, 0.096, 0.172, rail);
        if (c.high)
          for (const s of [-1, 1])
            c.box(x + s * width * 0.49, y + 0.6, front + 0.68, 0.14, 0.95, 1.04, trim);
      }
    }
  }
  for (let j = 1; j < 6; j++) c.box(0, j * 3.09, back - 0.208, w + 0.17, 0.15, 0.24, accent);
  for (let i = 0; i <= count; i++) {
    const x = (i - count / 2) * pitch;
    c.box(x, height / 2, front + 0.217, 0.44, height, 0.56, trim);
    c.box(x, height / 2, back - 0.145, 0.46, height, 0.38, accent);
  }
  for (const s of [-1, 1]) {
    c.box(s * (w / 2 + 0.06), height / 2, -0.42, 0.19, height - 0.5, 2.34, accent);
    for (let i = 0; i < 6; i++) {
      c.box(s * (w / 2 + 0.173), i * 3.09 + 1.8, -0.42, 0.1, 1.64, 1.38, pane);
      if (c.high) c.box(s * (w / 2 + 0.185), i * 3.09 + 1.8, -0.42, 0.124, 1.65, 0.103, trim);
    }
  }
  // Stairwell windows flank a recessed double entrance, facing uphill.
  c.box(0, 9.55, back - 0.176, 3.15, 17.8, 0.397, trim);
  for (let i = 0; i < 5; i++) c.box(0, 4.91 + i * 3.05, back - 0.406, 1.44, 1.65, 0.112, pane);
  c.box(0, 1.18, back - 0.422, 2.12, 2.61, 0.16, "#243d40");
  c.box(0, 1.18, back - 0.517, 0.076, 2.64, 0.056, trim);
  c.box(0, 2.661, back - 0.36, 3.62, 0.16, 0.71, accent);
  numberPlate(c, n, back - 0.441);
}

function roof(c: Campus, n: number, width: number, depth: number) {
  const pale = [11, 12, 13, 16, 17, 42, 43].includes(n);
  const tile = pale
    ? "#d8d1bd"
    : n > 100
      ? "#9b9486"
      : n === 41
        ? "#ab4e42"
        : ["#c9845e", "#ce8d64", "#b16b4e"][n % 3]!;
  c.rooftop = true;
  c.box(0, 18.56, 0, width, 0.31, depth, trim);
  c.box(0, 18.76, 0, width - 0.39, 0.134, depth - 0.39, tile);
  for (const s of [-1, 1]) {
    c.box(0, 18.803, s * (depth / 2 - 0.151), width, 0.216, 0.263, trim);
    c.box(s * (width / 2 - 0.15), 18.803, 0, 0.27, 0.216, depth - 0.46, trim);
  }
  const x = (n % 2 ? 1 : -1) * width * 0.31,
    z = -depth * 0.29;
  c.box(x, 19.162, z, 2.15, 0.78, 2.22, stone);
  c.box(x, 19.58, z, 2.38, 0.12, 2.37, trim);
  c.rooftop = false;
  if (c.high) {
    for (let i = -2; i <= 2; i++)
      c.box(i * width * 0.153, 18.833, 0, 0.054, 0.016, depth - 0.49, pale ? "#b9b5a8" : "#994f3d");
    for (let i = -2; i <= 2; i++) c.box(x + i * 0.31, 19.2, z + 1.122, 0.14, 0.41, 0.09, rail);
  }
}

export function haibinApartment(c: Campus, [n, x, z, yaw, width, depth]: HaibinHome) {
  const { ox, oz, axis, lot, finishKey, base, rooftop } = c;
  c.place(x, z, yaw);
  // Include the apron so player reports and walk-in visits carry the
  // number over this door even when the nearest tour stop is far away.
  const centre = c.project(0, -2.55);
  c.game.areas.push({
    name: homeName(n),
    rebuilt: true,
    en: n === 206 ? "Haibin East" : n > 100 ? "Postdoc Apartments" : "Haibin",
    outline: blockOutline([centre.x, centre.z, yaw, width + 0.8, depth + 7.5]),
  });
  c.lot = c.finishKey = "";
  c.rooftop = false;
  const w = width - 0.76,
    back = -depth / 2 + 0.8,
    front = depth / 2 - 1.36;
  const wall = plaster[n % plaster.length]!,
    accent = accents[(n * 7) % accents.length]!;
  const low = foundation(c, w, back, front);
  c.box(0, 9.27, (front + back) / 2, w, 18.54, front - back, wall);
  c.solid(0, (front + back) / 2, w + 0.4, front - back + 0.68, 18.92 - low, n === 206);
  facade(c, n, w, back, front, wall, accent);
  if (!c.scene.userData.recordLot) uphillSteps(c, back, n === 14);
  roof(c, n, width, depth);
  Object.assign(c, { ox, oz, axis, lot, finishKey, base, rooftop });
}

// Yield between rows to share the district load budget. No starter GLB,
// global random stream or offline lot schedule changes.
export function* haibinResidences(c: Campus) {
  const paths = new GradedPaving(c);
  const { ox, oz, axis } = c;
  for (const [i, home] of haibinHomes.entries()) {
    haibinApartment(c, home);
    const [n, x, z, a, w, d] = home;
    c.place(x, z, a);
    // On the bend above No.14 the entire verge is narrower than two metres.
    const depth = n === 14 ? 1.65 : 4.45;
    paths.box(0, 0.01, -d / 2 - depth / 2 + 0.31, w + 0.5, 0.056, depth, "#c6beae");
    paths.box(0, 0.047, -d / 2 - depth + 0.39, w + 0.5, 0.04, 0.15, "#e1d8c8");
    c.place(ox, oz, axis);
    if ((i + 1) % 8 === 0) yield;
  }
  yield;
  for (const [i, [x, z, u, v]] of haibinLinks.entries()) {
    const length = Math.hypot(u - x, v - z);
    c.place((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x));
    // Extend at each junction to meet the next strip on the same terrain.
    paths.box(0, 0.006 + (i % 2) * 0.004, 0, length + 1.24, 0.036, 1.85, "#b6ac98");
    c.place(ox, oz, axis);
    if (i % 22 === 21) yield;
  }
  for (const [x, z, u, v] of terraceLanes) {
    const length = Math.hypot(u - x, v - z);
    c.place((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x));
    paths.box(0, 0.009, 0, length + 0.75, 0.052, 4.65, "#a39e91");
    c.place(ox, oz, axis);
  }
  if (!c.scene.userData.recordLot) shoreWalk(c, paths);
  paths.finish();
}

// March 2021: a paved walk, then alternate tall and low palms in the
// grass beside the curb. The two crossovers and the bus apron stay clear.
function shoreWalk(c: Campus, paths: GradedPaving) {
  const { ox, oz, axis, seed, base, lot, finishKey, rooftop } = c;
  c.place();
  c.lot = c.finishKey = "";
  c.rooftop = false;
  const edge = [...shoreFronts.keys()];
  const walk: [number, number][] = [
    ...edge,
    [83.6, 321.1],
    [29, 305.8],
    [-14.5, 292.4],
    [-69.4, 270.1],
    [-93.6, 258.8],
    [-110.74, 253.34],
  ];
  paths.polygon(walk, 0.034, "#ac9e8e");
  // Curb ramps at the west and middle lanes. Their approach follows
  // the gap between the stone piers, not an axis through the dwellings.
  const bays: [number, number][][] = [
    [
      [-79.5, 253.5],
      [-88.7, 264.4],
      [-81.4, 267.4],
      [-76.8, 255.1],
    ],
    [
      [-1, 277.9],
      [-10, 296.4],
      [-1.9, 298.8],
      [3.48, 279.6],
    ],
    [
      [29.5, 305.3],
      [28.5, 308.56],
      [56, 316.3],
      [56.94, 313.1],
    ],
  ];
  for (const apron of bays) paths.polygon(apron, 0.043, "#8c867f");
  if (c.high) (c.scene.userData.pavedAreas ??= []).push(walk, ...bays);
  for (const [x, z, a, b] of [
    [-78, 266.2, -69.1, 270.35],
    [-69.1, 270.35, -14.5, 292.55],
    [-14.5, 292.55, -8.4, 294.53],
    [0, 297.21, 28.9, 306.1],
    [57.1, 314.1, 83.6, 321.48],
  ] as const) {
    const length = Math.hypot(a - x, b - z);
    c.place((x + a) / 2, (z + b) / 2, Math.atan2(z - b, a - x));
    paths.box(0, 0.055, 0, length, 0.087, 0.15, "#d2c8b5");
    paths.box(0, 0.027, -0.59, length, 0.047, 0.165, "#ae8963");
    // A low cast fence borders the verge. It follows the paving edge
    // in short courses independently of the taller residential enclosure.
    const n = Math.ceil(length / 1.75);
    for (let j = 0; j < n; j++) {
      const u = length * ((j + 0.5) / n - 0.5);
      const p = c.project(u, 0.17);
      c.base = terrainHeight(p.x, p.z);
      c.box(u, 0.294, 0.17, length / n + 0.022, 0.025, 0.028, "#33423d");
      const count = c.high ? 9 : 3;
      for (let k = 0; k < count; k++) {
        const t = u + ((k / count - 0.5) * length) / n;
        c.support(t, 0.152, 0.17, 0.019, 0.366, 0.024, "#364740");
      }
    }
  }
  c.place();
  // Keep this strip repeatable without advancing the campus foliage seed.
  c.seed = 1976;
  // The edge of the high road dips behind broadleaf crowns at the end
  // of the blue and white wall. Their roots lie behind the lower fence.
  for (const [x, z, s] of [
    [-129.6, 237.35, 0.93],
    [-126.2, 239.62, 1.27],
    [-122.85, 241.43, 1.07],
    [-119.08, 243.66, 1.18],
    [-115.35, 245.55, 1.09],
    // The broad crowns at the west end of the Law extension frame
    // the planted podium. The eastern belt turns towards the Arts court.
    [118, 320.1, 1.54],
    [128.2, 320.43, 1.88],
    [136.41, 323.3, 1.51],
    [147.27, 326.02, 1.65],
    [160.44, 328.05, 1.79],
    [173.2, 330.47, 1.55],
    [190.34, 341.1, 1.8],
    [269, 354.71, 1.52],
    [277, 355.8, 1.18],
    [367.6, 365.4, 1.62],
    [381, 372, 1.66],
    [391, 388, 1.4],
    [404, 398, 1.54],
    [420, 408, 1.64],
    [431, 413, 1.75],
    [518, 445, 1.42],
  ] as const) {
    const y = 4.36 * s;
    c.base = terrainHeight(x, z);
    c.support(x, y / 2, z, 0.175, y, 0.175, "#635541", 0, post);
    c.crown(x, z, s, y);
    c.solid(x, z, 0.36, 0.36, y, true);
  }
  for (const [x, z, height] of [
    [-101.6, 255.9, 3.74],
    [-94, 259.4, 9.7],
    [-76.1, 267.65, 9.3],
    [-69, 271.15, 4.05],
    [-61.8, 274.08, 10.6],
    [-53.9, 277.21, 3.96],
    [-46.3, 280.4, 10.24],
    [-38.2, 283.36, 3.68],
    [-30.7, 286.76, 9.81],
    [-22.6, 289.83, 4.14],
    [-15.24, 292.95, 10.5],
    [3.9, 299.2, 10.2],
    [11.64, 301.61, 3.52],
    [19.24, 304.03, 10.3],
    [26.69, 306.33, 3.92],
    [59.67, 315.75, 10.6],
    [67.49, 317.9, 3.67],
    [75.44, 320.23, 9.97],
    [82.11, 322.03, 3.49],
    [217, 340.57, 4.23],
    [223, 343.86, 5.24],
    [229, 345.9, 4.5],
    [235, 348.09, 5.3],
    [241, 349.63, 4.86],
    [248, 352.97, 5.64],
    [254, 354.57, 4.85],
  ] as const) {
    c.base = terrainHeight(x, z);
    const tall = height > 6;
    c.support(x, height * 0.5, z, 0.204, height, 0.204, tall ? "#9a978b" : "#755741", 0, post);
    c.fronds(x, z, tall ? 1.23 : 0.88, height);
    c.solid(x, z, 0.41, 0.41, height, true);
  }
  c.place(ox, oz, axis);
  Object.assign(c, { seed, base, lot, finishKey, rooftop });
}
