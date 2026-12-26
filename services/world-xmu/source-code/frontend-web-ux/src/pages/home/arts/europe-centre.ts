import { base, frame, glass, ivory, level, pitch, stone, trim, type Site, floorID } from "./frame";

import { centreFront as centre } from "./terrace-plan";
const railBrown = "#4a382e";
const railCap = "#674c3b";
const coping = "#c4baab";
const face = "#eeede3";
const low = level(0);
const mid = (level(0) + level(1)) / 2;
const upper = level(1);
const stairX = 8.16;
const stairZ = 1.13;
const footZ = 5.86;
const turnZ = 2.2;
const turnX = 6.12;
const balconyX = 2.34;
const landingFront = stairZ + 1.075;
const doorX = -3.55;

function guard(s: Site, x: number, z: number, endX: number, endZ: number, y: number, dy = 0) {
  const here = s.axes;
  const length = Math.hypot(endX - x, endZ - z);
  s.at(frame(here, x, z, Math.atan2(x - endX, z - endZ)));
  const slope = Math.atan2(dy, length);
  for (const h of [0.275, 0.525, 0.775, 1.02])
    s.c.box(
      0,
      y + h + dy / 2,
      -length / 2,
      0.043,
      0.052,
      Math.hypot(length, dy),
      h > 1 ? railCap : railBrown,
      0,
      0,
      slope,
    );
  const posts = Math.ceil(length / 0.92);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    s.box(0, -length * t, 0.056, 0.058, y + dy * t - 0.031, y + dy * t + 1.047, railBrown);
  }
  const sectors = dy ? Math.ceil(length / 1.03) : 1;
  for (let i = 0; i < sectors; i++) {
    const a = i / sectors,
      b = (i + 1) / sectors;
    s.block(
      0,
      (-length * (a + b)) / 2,
      0.055,
      length * (b - a),
      y + dy * a - 0.038,
      y + dy * b + 1.05,
    );
  }
  s.at(here);
}

// Local -Z is uphill. Register both runs as separate flights and let the
// last nosing of each meet the flat turn or balcony at the same elevation.
function run(s: Site, width: number, length: number, y: number, top: number, raised = false) {
  const count = 12;
  const tread = length / count;
  const rise = (top - y) / count;
  const deck = s.floor.flight(s.c, 0, 0, width, tread, count, base + top, rise, floorID(0));
  deck.hint = raised ? "中国欧洲艺术中心 · 沿门头梯上二层" : "中国欧洲艺术中心 · 沿石壁上折梯";
  for (let i = 0; i < count; i++) {
    const h = y + (i + 1) * rise;
    const z = -(i + 0.5) * tread;
    s.box(0, z, width, tread, raised ? h - 0.198 : y - 0.046, h, raised ? face : stone);
    s.box(
      0,
      -i * tread - 0.018,
      width - 0.026,
      0.037,
      h - 0.024,
      h + 0.002,
      raised ? stone : coping,
    );
  }

  if (raised) {
    // The white soffit follows the flight above the glass entry. Its
    // underside remains above the first-floor pedestrian envelope.
    s.c.box(
      0,
      y + (top - y) / 2 - 0.058,
      -length / 2,
      width + 0.062,
      0.09,
      Math.hypot(length, top - y),
      face,
      0,
      0,
      Math.atan2(top - y, length),
    );
  }

  for (const side of [-1, 1]) {
    const edge = side * (width / 2 - 0.045);
    guard(s, edge, 0, edge, -length, y + rise * 0.46, top - y - rise * 0.46);
  }
}

function exteriorStairs(s: Site) {
  s.at(frame(centre, stairX, footZ));
  run(s, 2.4, footZ - turnZ, low, mid);
  s.at(frame(centre, turnX, stairZ, Math.PI / 2));
  run(s, 2.15, turnX - balconyX, mid, upper, true);
  s.at(centre);

  // Separate the low, stair-side slab from the high over-door balcony.
  s.box((turnX + 9.36) / 2, 0.91, 9.36 - turnX, 2.58, mid - 0.105, mid, face);
  s.floor.landing(s.c, (turnX + 9.36) / 2, 0.91, 9.36 - turnX, 2.58, base + mid, floorID(0), true);
  s.zone(turnX, 9.36, -0.38, turnZ, mid, "中国欧洲艺术中心 · 折梯平台", undefined, true);
  guard(s, turnX, -0.34, 9.36, -0.34, mid);
  guard(s, turnX + 0.04, -0.34, turnX + 0.04, 0.09, mid);
  guard(s, 9.32, -0.34, 9.32, turnZ, mid);
  guard(s, turnX, turnZ - 0.045, stairX - 1.2, turnZ - 0.045, mid);

  s.slab(-6.17, balconyX, -0.17, landingFront, upper, floorID(1), "#ded8cc", 0.29);
  s.zone(
    -6.17,
    balconyX,
    -0.08,
    landingFront,
    upper,
    "中国欧洲艺术中心 · 二层门廊",
    undefined,
    true,
  );
  s.box(
    (-6.17 + balconyX) / 2,
    landingFront + 0.009,
    8.51,
    0.055,
    upper - 0.27,
    upper - 0.033,
    face,
  );
  guard(s, -6.13, landingFront - 0.04, balconyX, landingFront - 0.04, upper);
  guard(s, -6.13, 0.11, -6.13, landingFront - 0.04, upper);

  const stoneBack = -0.54;
  s.wall(9.64, (footZ + stoneBack) / 2, 0.58, footZ - stoneBack, low - 0.23, low + 2.88, "#af9981");
  s.box(
    9.64,
    (footZ + stoneBack) / 2,
    0.69,
    footZ - stoneBack + 0.088,
    low + 2.88,
    low + 3.032,
    "#aca190",
  );
  for (let i = 0; i < 5; i++) {
    const z = 0.16 + i * 1.23;
    const step = 0.084 * Math.cos(i * 1.82);
    s.box(9.91 + step, z, 0.56, 1.23, low + 2.88, low + 3.12 + step, "#998573", step);
  }
}

function glazedBay(s: Site, l: number, r: number, y: number, h: number, count: number) {
  const x = (l + r) / 2;
  s.wall(x, 0, r - l, 0.086, y, y + h, glass);
  s.box(x, 0, r - l, 0.155, y, y + 0.061, railBrown);
  s.box(x, 0, r - l, 0.155, y + h - 0.058, y + h, railBrown);
  for (let i = 0; i <= count; i++)
    s.box(l + ((r - l) * i) / count, 0, 0.067, 0.155, y, y + h, "#555957");
}

function entrance(s: Site, y: number, first: boolean) {
  const l = doorX - 2.02;
  const r = doorX + 2.02;
  const w = first ? 2.16 : 1.96;
  const top = first ? 2.48 : 2.37;
  for (const side of [-1, 1]) {
    const jamb = doorX + (side * w) / 2;
    const edge = doorX + side * 2.02;
    const x = (jamb + edge) / 2;
    glazedBay(s, Math.min(jamb, edge), Math.max(jamb, edge), y + 0.064, top - 0.064, 2);
    s.box(doorX + side * (w / 2 + 0.019), 0.02, 0.051, 0.238, y, y + top + 0.021, railBrown);
    // The folded shutters rest beside the entry, outside its clear width.
    for (let i = 0; i < 5; i++) {
      s.box(
        x + side * (0.197 + i * 0.045),
        0.116,
        0.024,
        0.055,
        y + 0.039,
        y + top - 0.024,
        i % 2 ? "#596165" : "#767773",
      );
    }
    s.box(doorX + side * (w / 2 + 0.093), 0.147, 0.036, 0.09, y + 0.93, y + 1.22, "#bcbcb4");
  }
  glazedBay(s, l + 0.028, r - 0.028, y + top, first ? 0.58 : 0.39, 3);
  s.box(doorX, 0.011, w, 0.42, y - 0.049, y + 0.003, "#b8afa3");

  const head = y + (first ? pitch - 0.15 : 2.79);
  const sill = y + (first ? 3.06 : 2.76);
  s.wall(doorX, 0, r - l, 0.194, sill, head, face);
  s.wall((-6.5 + l) / 2, 0, l + 6.5, 0.194, y, head, face);
  s.wall((6.5 + r) / 2, 0, 6.5 - r, 0.194, y, head, face);
  if (!first) glazedBay(s, -6.4, 6.43, y + 2.786, 0.52, 12);
}

type ReliefPoint = readonly [number, number];

function ribbons(s: Site, height: number) {
  const lowerEdge = height + 1.49;
  const upperEdge = height + 4.31;
  const middle = (lowerEdge + upperEdge) / 2;
  s.box(0, 0.044, 9.67, 0.128, lowerEdge, upperEdge, "#a58b74");
  s.box(0, 0.09, 9.73, 0.101, lowerEdge - 0.057, lowerEdge + 0.012, "#b8a38d");
  s.box(0, 0.09, 9.73, 0.101, upperEdge - 0.012, upperEdge + 0.057, "#d3c3ad");

  function relief(a: ReliefPoint, b: ReliefPoint, w: number, depth: number, shade: string) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    s.c.box(
      (a[0] + b[0]) / 2,
      middle + (a[1] + b[1]) / 2,
      depth,
      Math.hypot(dx, dy) + 0.035,
      w,
      0.046,
      shade,
      0,
      Math.atan2(dy, dx),
    );
  }

  function sweep(
    [start, bend, crest, end]: readonly [ReliefPoint, ReliefPoint, ReliefPoint, ReliefPoint],
    pieces: number,
    weight: number,
    depth: number,
    shade: string,
  ) {
    let previous = start;
    for (let j = 1; j <= pieces; j++) {
      const t = j / pieces;
      const k = 1 - t;
      const a = k * k * k;
      const b = 3 * k * k * t;
      const c = 3 * k * t * t;
      const d = t * t * t;
      const next = [
        a * start[0] + b * bend[0] + c * crest[0] + d * end[0],
        a * start[1] + b * bend[1] + c * crest[1] + d * end[1],
      ] as const;
      const fullness = 0.42 + 0.58 * Math.sin((Math.PI * (j - 0.5)) / pieces);
      relief(previous, next, weight * fullness, depth, shade);
      previous = next;
    }
  }

  // Original crossing currents in two tones. The photos inform the band
  // and the spacing of the relief, while the curves are drawn for this wall.
  const cream = "#dcc8aa";
  const sand = "#cdb293";
  const umber = "#8f6e56";
  const currents = [
    [
      [-4.53, 0.57],
      [-4.02, 1.48],
      [-3.65, -0.48],
      [-2.48, 0.33],
    ],
    [
      [-4.48, -1.06],
      [-3.87, 0.42],
      [-3.19, -1.26],
      [-2.48, -0.53],
    ],
    [
      [-3.19, 0.92],
      [-2.82, 0.02],
      [-1.78, 1.49],
      [-1.11, 0.69],
    ],
    [
      [-2.37, -0.21],
      [-1.8, -1.63],
      [-0.84, 0.78],
      [-0.12, -0.62],
    ],
    [
      [-1.65, -1.13],
      [-1.16, -0.55],
      [-0.17, -1.63],
      [0.52, -0.71],
    ],
    [
      [-1.1, 0.23],
      [-0.64, 0.82],
      [-0.12, 0.96],
      [0.78, 0.69],
    ],
    [
      [0.06, 1.14],
      [0.64, 0.9],
      [1.4, -0.22],
      [1.93, 0.54],
    ],
    [
      [0.31, -0.26],
      [0.79, -0.9],
      [1.49, 0.23],
      [1.96, -0.47],
    ],
    [
      [1.32, -1.11],
      [1.86, -0.63],
      [2.24, -1.19],
      [2.94, -0.71],
    ],
    [
      [1.94, 1.05],
      [2.44, -0.05],
      [2.77, 0.25],
      [3.53, 0.81],
    ],
    [
      [2.65, -0.4],
      [3.12, 0.08],
      [3.25, -0.96],
      [4.55, -0.56],
    ],
    [
      [3.46, 0.25],
      [3.88, -0.29],
      [3.83, 1.35],
      [4.52, 0.79],
    ],
  ] as const;
  for (const [i, curve] of currents.entries()) {
    sweep(curve, 9, 0.26 + (i % 5) * 0.044, 0.119 + (i % 3) * 0.004, i % 3 === 1 ? sand : cream);
  }

  const inlays = [
    [
      [-4.13, 0.06],
      [-4.01, 0.33],
      [-3.68, 0.21],
      [-3.48, 0.01],
    ],
    [
      [-3.69, -1.05],
      [-3.49, -0.64],
      [-3.36, -0.58],
      [-3.01, -0.71],
    ],
    [
      [-3.25, 0.58],
      [-3.03, 0.75],
      [-3.29, 1.18],
      [-2.78, 1.16],
    ],
    [
      [-2.59, -0.03],
      [-2.41, 0.33],
      [-2.05, 0.01],
      [-1.91, 0.34],
    ],
    [
      [-2.54, -1.06],
      [-2.17, -0.67],
      [-1.92, -1.23],
      [-1.75, -0.88],
    ],
    [
      [-1.75, 0.86],
      [-1.35, 0.45],
      [-1.46, 1.09],
      [-1.01, 1.11],
    ],
    [
      [-0.78, -0.42],
      [-0.72, -0.11],
      [-0.33, -0.04],
      [-0.13, 0.07],
    ],
    [
      [0.17, 0.09],
      [0.4, -0.1],
      [0.73, 0.27],
      [0.85, 0.38],
    ],
    [
      [1.03, 0.86],
      [1.19, 1.25],
      [1.36, 0.91],
      [1.58, 0.68],
    ],
    [
      [2.04, -0.67],
      [2.34, -0.48],
      [2.31, 0.03],
      [2.79, -0.25],
    ],
    [
      [3.02, 1.04],
      [3.12, 0.76],
      [3.34, 1.3],
      [3.66, 1.02],
    ],
    [
      [3.54, -0.94],
      [3.85, -1.26],
      [4.12, -0.67],
      [4.49, -1.07],
    ],
  ] as const;
  for (const [i, curve] of inlays.entries()) {
    sweep(curve, 5, 0.114 + (i % 4) * 0.026, 0.129 + (i % 2) * 0.005, i % 3 === 0 ? cream : umber);
  }

  const eddies = [
    [-4.32, 0.97, 0.22, 0.5],
    [-3.04, -0.15, 0.32, -0.36],
    [-1.52, -0.51, 0.22, 1.5],
    [-0.85, 0.94, 0.19, 2.4],
    [0.59, -0.95, 0.24, 3.58],
    [2.65, 0.63, 0.24, -1.1],
    [4.22, 0.29, 0.27, 2.95],
  ] as const;
  for (const [i, [u, v, radius, phase]] of eddies.entries()) {
    let previous: ReliefPoint = [u + radius * Math.cos(phase), v + 0.74 * radius * Math.sin(phase)];
    for (let j = 1; j <= 6; j++) {
      const angle = phase + j * 0.66;
      const r = radius * (1 - j * 0.076);
      const next = [u + r * Math.cos(angle), v + 0.74 * r * Math.sin(angle)] as const;
      relief(previous, next, 0.108 - j * 0.009, 0.137, i % 2 ? sand : cream);
      previous = next;
    }
  }

  const flecks = [
    [-4.6, -0.27, 0.23, 0.13],
    [-3.85, 0.67, 0.21, -0.12],
    [-2.89, -1.11, 0.22, 0.14],
    [-2.42, 1.09, 0.18, -0.17],
    [-0.77, 0.14, 0.17, 0.17],
    [-0.24, 0.98, 0.23, 0.09],
    [1.36, 0.17, 0.21, -0.13],
    [2.25, 0.83, 0.19, -0.19],
    [3.17, -0.9, 0.28, 0.07],
    [4.4, -0.2, 0.25, 0.19],
  ] as const;
  for (const [i, [u, v, dx, dy]] of flecks.entries()) {
    relief([u, v], [u + dx, v + dy], 0.105, 0.135, i % 3 ? cream : umber);
  }
}

function facade(s: Site) {
  entrance(s, low, true);
  entrance(s, upper, false);
  const cap = level(2);
  s.wall(0, 0, 13, 0.221, upper + 3.302, cap, face);
  s.box(0, 0.145, 13.14, 0.27, cap - 0.321, cap - 0.148, trim);
  s.box(0, 0.112, 13.01, 0.19, low + 3.55, upper - 0.025, face);

  s.box(0.81, 0.106, 4.24, 0.053, low + 0.767, low + 2.66, "#e3d9c7");
  s.label("中国欧洲艺术中心", 1.1, 0.145, low + 1.974, 2.94, 0.327, 0, "transparent", "#9d7940");
  s.box(1.1, 0.141, 2.76, 0.018, low + 1.662, low + 1.685, "#bfa37a");
  const crest = [
    [0.193, 0.394],
    [0.014, 0.421],
    [-0.164, 0.234],
    [-0.225, -0.046],
    [-0.154, -0.289],
    [0.022, -0.414],
    [0.201, -0.307],
  ] as const;
  for (const [i, [u, v]] of crest.slice(0, -1).entries()) {
    const [endU, endV] = crest[i + 1]!;
    s.c.box(
      -0.903 + (u + endU) / 2,
      low + 1.716 + (v + endV) / 2,
      0.165,
      Math.hypot(endU - u, endV - v) + 0.044,
      0.069,
      0.071,
      "#ad8844",
      0,
      Math.atan2(endV - v, endU - u),
    );
  }
  s.box(-0.777, 0.167, 0.201, 0.065, low + 1.742, low + 1.799, "#ba964f");
  s.box(4.65, 0.119, 2.69, 0.101, low + 0.69, low + 3.21, "#c7c1b2");
  s.box(4.65, 0.177, 2.48, 0.026, low + 0.782, low + 3.113, "#608184");
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * 0.209;
    s.c.box(
      4.68 + dx,
      low + 1.83 - 0.203 * Math.cos(i * 0.73),
      0.206 + 0.004 * i,
      1.45 - i * 0.106,
      0.174,
      0.028,
      i % 2 ? "#c0d0bf" : "#a9c3b8",
      0,
      -0.49 + i * 0.17,
    );
  }

  s.wall(0, -9.89, 13, 0.22, low, cap, ivory);
  for (const side of [-1, 1]) {
    const x = side * 6.405;
    s.wall(x, -5.02, 0.19, 9.82, low, upper + 0.565, ivory);
    s.wall(x, -5.02, 0.19, 9.82, upper + 3.15, cap, ivory);

    s.at(frame(centre, x, -5.04, (side * Math.PI) / 2));
    glazedBay(s, -4.12, 4.12, upper + 0.56, 2.599, 7);
    s.wall(-4.515, 0, 0.79, 0.19, upper + 0.56, upper + 3.159, ivory);
    s.wall(4.515, 0, 0.79, 0.19, upper + 0.56, upper + 3.159, ivory);
    s.at(centre);
  }

  s.at(frame(centre, -6.51, -5, -Math.PI / 2));
  ribbons(s, low);
  for (const u of [-4.37, -2.16, 0, 2.16, 4.37])
    s.box(u, 0.034, 0.204, 0.153, 1.08, low + 0.27, "#d0c2ad");
  s.at(centre);

  s.roof(-6.64, 6.64, -10.04, 0.18, cap);
  s.box(0, -4.951, 12.91, 9.98, cap - 0.012, cap + 0.017, "#a4604e");
  for (const z of [-9.9, 0.036]) s.box(0, z, 13.06, 0.194, cap, cap + 0.511, ivory);
  for (const x of [-6.44, 6.44]) s.box(x, -4.93, 0.193, 9.9, cap, cap + 0.508, ivory);
}

function exhibits(s: Site, y: number, first: boolean) {
  const colors = first ? ["#4f7274", "#b47859", "#887056"] : ["#756987", "#b19357", "#547f85"];
  for (const [i, x] of [-4.64, -0.58, 3.6].entries()) {
    const art = colors[i % colors.length]!;
    s.box(x, -9.724, 1.72, 0.079, y + 0.93, y + 2.537, "#5c4d41");
    s.box(x, -9.677, 1.62, 0.031, y + 0.989, y + 2.482, "#efe4cf");
    s.box(x, -9.658, 1.33, 0.032, y + 1.132, y + 2.326, art);
    s.c.box(x - 0.061, y + 1.743, -9.631, 0.241, 1.008, 0.022, "#d3bd88", 0, -0.613 + 0.309 * i);
    s.c.box(x + 0.147, y + 1.718, -9.614, 0.461, 0.852, 0.022, "#727860", 0, 0.425);
    s.box(x + 0.562, -9.751, 0.257, 0.032, y + 0.715, y + 0.857, "#d4cbbb");
  }
  for (const x of [2.29, 4.55]) {
    s.wall(x, -5.82, 0.76, 0.71, y, y + 0.914, "#ded7c6");
    s.box(x, -5.82, 0.809, 0.761, y + 0.914, y + 0.965, "#e9e1d0");
    s.column(x, -5.82, 0.161, y + 0.965, y + 1.058, "#a48668", false);
    s.column(x, -5.82, 0.209, y + 1.058, y + 1.389, colors[0]!, false);
    s.column(x, -5.82, 0.106, y + 1.389, y + 1.466, colors[1]!, false);
  }

  for (const z of [-2.48, -7.11]) {
    s.box(0, z, 9.18, 0.071, y + pitch - 0.326, y + pitch - 0.205, "#555452");
    for (const x of [-3.37, 0, 3.37])
      s.box(x, z, 0.274, 0.082, y + pitch - 0.334, y + pitch - 0.326, "#fff4d1");
  }
}

export function europeCentre(s: Site) {
  s.at(centre, "414 广场");
  // See 414/阶顶航拍 for evidence on the two visible runs. Matching
  // elevations, exact tread counts and the two interiors are inferred.
  s.wall(0, -4.95, 13, 9.9, -0.18, low - 0.216, "#ded8cb");
  s.slab(-6.5, 6.5, -10, 0.115, low, floorID(0), "#dcd4c2", 0.216);
  s.slab(-6.5, 6.5, -10, 0.115, upper, floorID(1), "#e5dbcb");
  s.zone(-6.4, 6.4, -9.89, -0.04, low, "中国欧洲艺术中心 · 一层展厅");
  s.zone(-6.4, 6.4, -9.89, -0.04, upper, "中国欧洲艺术中心 · 二层展厅");
  facade(s);
  exhibits(s, low, true);
  exhibits(s, upper, false);
  exteriorStairs(s);
}
