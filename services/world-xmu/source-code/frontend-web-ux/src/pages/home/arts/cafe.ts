import { post } from "../campus";
import { frame, level, west, type Site } from "./frame";
import { grand } from "./pianos";

const floor = level(1);
const oak = "#87603c";
const edge = "#684629";
const amber = "#a67b4e";
const reed = "#c4ac79";
const ceramic = "#ddd5bd";
const iron = "#38302b";
const coffee = "#473023";
const plankTones = ["#af8f6b", "#a88664", "#b09171", "#b99a75", "#a88969", "#b4936d"];
const slatTones = ["#9f7e56", "#997550", "#a4825a", "#ad8d66"];

type Point = readonly [x: number, y: number, z: number];

// A tapered round section between two points, shared by chair backs and stems.
function rail(s: Site, a: Point, b: Point, radius: number, color: string, overlap = 0) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const horizontal = Math.hypot(dx, dz);
  s.c.add(
    post,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    radius,
    Math.hypot(horizontal, dy) + overlap,
    radius,
    color,
    Math.atan2(dx, dz),
    0,
    Math.atan2(horizontal, dy),
  );
}

function finishes(s: Site) {
  s.box(19.84, 39.72, 39.36, 8.34, floor + 0.003, floor + 0.007, "#765d45");
  for (let row = 0; row < 87; row++) {
    const z = 35.656 + row * 0.12;
    // Stop each straight course inside the existing stepped arc of the slab.
    let left = 0.16;
    let right = 39.52;
    if (z > 43.78) {
      const halfWidth = 24 * Math.sqrt(Math.max(0, (46.22 - z - 0.085) / 2.55));
      const firstBay = Math.max(0, Math.ceil((16 - halfWidth - 0.835) / 1.518));
      const lastBay = Math.min(25, Math.floor((16 + halfWidth - 0.835) / 1.518));
      left = Math.max(left, 0.09 + firstBay * 1.518);
      right = Math.min(right, 1.58 + lastBay * 1.518);
    }
    const tone = (Math.imul(row, 17) ^ (row >> 2)) % plankTones.length;
    s.box(
      (left + right) / 2,
      z,
      right - left,
      0.115,
      floor + 0.008,
      floor + 0.015,
      plankTones[tone]!,
    );
  }

  s.box(19.86, 39.83, 39.36, 8.38, floor + 3.58, floor + 3.647, "#433a32");
  for (let row = 0; row < 45; row++) {
    const z = 35.72 + row * 0.185;
    s.box(19.86, z, 39.36, 0.051, floor + 3.473, floor + 3.59, slatTones[row % slatTones.length]!);
  }
  for (const x of [3.1, 9.7, 16.3, 22.9, 29.5, 36.1]) {
    for (const z of [37.696, 42.565]) {
      s.column(x, z, 0.109, floor + 3.448, floor + 3.517, iron, false);
      s.column(x, z, 0.069, floor + 3.444, floor + 3.45, "#fff4d1", false);
    }
  }

  // Plaster, timber skirting and dado at the solid piers between the four doors.
  for (const [left, right] of [
    [0.24, 6.034],
    [8.466, 23.384],
    [25.816, 31.169],
    [33.631, 36.094],
    [38.526, 39.5],
  ] as const) {
    const x = (left + right) / 2;
    const width = right - left;
    s.box(x, 35.59, width, 0.041, floor + 0.74, floor + 3.56, "#ded5c2");
    s.box(x, 35.598, width, 0.045, floor + 0.027, floor + 0.735, "#9e7550");
    s.box(x, 35.619, width, 0.081, floor + 0.727, floor + 0.761, oak);
    s.box(x, 35.621, width, 0.085, floor + 0.019, floor + 0.104, edge);
  }
}

function chair(s: Site, x: number, z: number, yaw: number, segments = 9) {
  const prev = s.axes;
  s.at(frame(prev, x, z, yaw));
  s.block(0, -0.015, 0.55, 0.5, floor, floor + 0.827);
  s.box(0, 0, 0.51, 0.478, floor + 0.44, floor + 0.471, edge);
  s.box(0, 0.01, 0.46, 0.432, floor + 0.47, floor + 0.49, reed);
  for (const sign of [-1, 1]) {
    rail(s, [sign * 0.244, floor, 0.216], [sign * 0.259, floor + 0.724, 0.079], 0.023, oak);
    rail(s, [sign * 0.243, floor, -0.249], [sign * 0.205, floor + 0.458, -0.168], 0.025, oak);
    if (segments === 9) s.box(sign * 0.214, -0.017, 0.027, 0.4, floor + 0.188, floor + 0.217, oak);
  }
  rail(s, [0, floor + 0.455, -0.185], [0, floor + 0.621, -0.223], 0.025, edge);
  for (const sign of [-1, 1]) {
    rail(s, [0, floor + 0.602, -0.221], [sign * 0.123, floor + 0.819, -0.228], 0.023, edge);
  }
  const arc = (angle: number): Point => [
    0.273 * Math.cos(angle),
    floor + 0.714 + 0.119 * Math.sin(angle),
    0.091 - 0.357 * Math.sin(angle),
  ];
  for (let j = 0; j < segments; j++) {
    rail(s, arc((j * Math.PI) / segments), arc(((j + 1) * Math.PI) / segments), 0.025, oak, 0.021);
  }
  s.at(prev);
}

function cup(s: Site, x: number, z: number, y: number, color = ceramic) {
  s.column(x, z, 0.054, y, y + 0.009, color, false);
  s.column(x, z, 0.035, y + 0.009, y + 0.058, color, false);
  s.column(x, z, 0.028, y + 0.058, y + 0.06, coffee, false);
  rail(s, [x + 0.031, y + 0.05, z], [x + 0.054, y + 0.041, z], 0.007, color);
  rail(s, [x + 0.054, y + 0.041, z], [x + 0.033, y + 0.022, z], 0.007, color);
}

function tea(s: Site, x: number, z: number, y: number) {
  s.box(x, z, 0.427, 0.233, y, y + 0.021, edge);
  s.box(x, z, 0.384, 0.19, y + 0.02, y + 0.028, amber);
  const clay = "#89704f";
  s.column(x - 0.1, z, 0.072, y + 0.028, y + 0.096, clay, false);
  s.column(x - 0.1, z, 0.05, y + 0.096, y + 0.115, clay, false);
  s.column(x - 0.1, z, 0.013, y + 0.114, y + 0.136, edge, false);
  rail(s, [x - 0.065, y + 0.061, z], [x - 0.01, y + 0.117, z], 0.016, clay);
  rail(s, [x - 0.143, y + 0.072, z], [x - 0.18, y + 0.101, z], 0.014, clay);
  rail(s, [x - 0.18, y + 0.101, z], [x - 0.147, y + 0.119, z], 0.014, clay);
  cup(s, x + 0.069, z - 0.035, y + 0.028, "#9ba787");
  cup(s, x + 0.141, z + 0.048, y + 0.028, "#9ba787");
}

function table(s: Site, x: number, z: number, width: number, depth: number, lattice = false) {
  s.block(x, z, width, depth, floor, floor + 0.77);
  s.box(x, z, width, depth, floor + 0.729, floor + 0.77, edge);
  s.box(x, z, width - 0.044, depth - 0.046, floor + 0.768, floor + 0.78, oak);
  for (const sign of [-1, 1]) {
    s.box(
      x,
      z + (sign * (depth - 0.103)) / 2,
      width - 0.079,
      0.038,
      floor + 0.645,
      floor + 0.727,
      amber,
    );
    for (const end of [-1, 1]) {
      s.box(
        x + (sign * (width - 0.13)) / 2,
        z + (end * (depth - 0.13)) / 2,
        0.053,
        0.053,
        floor,
        floor + 0.733,
        edge,
      );
    }
  }
  if (lattice) {
    for (const y of [floor + 0.2, floor + 0.357]) {
      for (const offset of [-0.23, -0.075, 0.075, 0.23]) {
        s.box(x, z + offset, width - 0.077, 0.037, y, y + 0.027, oak);
      }
      for (let j = -3; j <= 3; j++) {
        s.box(x + j * 0.33, z, 0.031, 0.482, y, y + 0.026, amber);
      }
    }
  }
}

function teaSeating(s: Site) {
  table(s, 12.15, 40.83, 2.54, 0.72, true);
  for (const [i, x] of [11.29, 12.15, 13.01].entries()) {
    chair(s, x, 40.16, (i - 1) * 0.086);
    chair(s, x + 0.034, 41.52, Math.PI + (1 - i) * 0.075);
  }
  tea(s, 12.21, 40.87, floor + 0.78);
  s.box(11.34, 40.84, 0.205, 0.027, floor + 0.78, floor + 0.993, "#6d5140");
  s.box(11.34, 40.85, 0.173, 0.008, floor + 0.807, floor + 0.977, "#ac8b63");

  // Low paneled divider with a pale upper rail, set back behind the tea seats.
  s.wall(12.13, 39.45, 3.58, 0.116, floor, floor + 0.858, oak);
  for (let j = 0; j < 13; j++) {
    s.box(
      10.49 + j * 0.274,
      39.516,
      0.249,
      0.021,
      floor + 0.11,
      floor + 0.818,
      j % 3 ? amber : oak,
    );
  }
  s.box(12.13, 39.45, 3.624, 0.159, floor + 0.851, floor + 0.881, edge);
  for (let j = 0; j < 3; j++) {
    s.box(10.96 + j * 1.172, 39.45, 1.133, 0.036, floor + 0.879, floor + 1.147, "#b5d5c7");
  }
  s.box(12.13, 39.45, 3.618, 0.054, floor + 1.143, floor + 1.165, "#9b9f90");

  table(s, 5.29, 43.48, 1.4, 0.68);
  chair(s, 4.89, 44.153, Math.PI + 0.12, 5);
  chair(s, 5.37, 42.802, 0.12, 5);
  cup(s, 5.47, 43.52, floor + 0.78);
  cup(s, 5.03, 43.43, floor + 0.78);

  table(s, 28.92, 43.93, 0.83, 0.76);
  chair(s, 28.235, 43.89, Math.PI / 2 + 0.14, 5);
  chair(s, 29.635, 43.96, -Math.PI / 2, 5);
  cup(s, 29.053, 43.889, floor + 0.78);
  cup(s, 28.746, 43.967, floor + 0.78);
}

function serviceBar(s: Site) {
  const x = 35.15;
  const z = 41.33;
  s.wall(x, z, 0.67, 3.35, floor, floor + 1.014, oak);
  s.box(x, z, 0.872, 3.48, floor + 1.014, floor + 1.071, "#494238");
  s.box(x - 0.345, z, 0.114, 3.348, floor + 0.079, floor + 0.122, edge);
  for (let j = 0; j < 8; j++) {
    s.box(
      x - 0.344,
      z - 1.451 + j * 0.413,
      0.037,
      0.384,
      floor + 0.141,
      floor + 0.988,
      j % 3 ? amber : oak,
    );
  }

  // The aisle between both worktops remains open for the barista.
  const back = 36.65;
  s.wall(back, z, 0.49, 2.87, floor, floor + 0.884, oak);
  s.box(back, z, 0.552, 2.928, floor + 0.883, floor + 0.924, edge);
  for (const offset of [-0.945, 0, 0.945]) {
    s.box(back - 0.253, z + offset, 0.04, 0.913, floor + 0.126, floor + 0.858, amber);
    s.box(back - 0.285, z + offset, 0.026, 0.22, floor + 0.706, floor + 0.735, iron);
  }
  s.box(x + 0.06, z - 0.61, 0.475, 0.648, floor + 1.075, floor + 1.414, iron);
  s.box(x - 0.119, z - 0.61, 0.182, 0.653, floor + 1.074, floor + 1.104, "#878276");
  s.box(x - 0.106, z - 0.61, 0.222, 0.632, floor + 1.319, floor + 1.401, "#77756e");
  for (const offset of [-0.169, 0.165]) {
    s.column(x - 0.19, z - 0.61 + offset, 0.046, floor + 1.281, floor + 1.33, "#77756e", false);
    s.box(x - 0.232, z - 0.61 + offset, 0.102, 0.025, floor + 1.29, floor + 1.319, iron);
    cup(s, x - 0.175, z - 0.61 + offset, floor + 1.104);
  }
  s.box(x, z + 0.76, 0.38, 0.28, floor + 1.071, floor + 1.087, edge);
  cup(s, x - 0.08, z + 0.71, floor + 1.087);
  cup(s, x + 0.08, z + 0.805, floor + 1.087);
  for (const [i, offset] of [-0.64, -0.418, -0.206, 0.882].entries()) {
    const y = floor + 1.056 + (i % 3) * 0.034;
    s.column(back, z + offset, 0.073, floor + 0.924, y, i % 2 ? "#9d997f" : "#877251", false);
    s.column(back, z + offset, 0.077, y, y + 0.021, edge, false);
  }
}

function decor(s: Site) {
  // A planted column between the grand and the tea seats is visible in the
  // student union's 2014 café photograph.
  s.column(16.02, 39.22, 0.188, floor, floor + 3.48, "#ded6c5");
  s.column(16.02, 39.22, 0.22, floor, floor + 0.115, "#b4a58e", false);
  s.column(16.203, 39.218, 0.128, floor + 2.87, floor + 3.04, "#8d6748", false);
  const greens = ["#647342", "#8e924c", "#7b8547", "#535f3a"];
  for (let strand = 0; strand < 4; strand++) {
    const x = 16.2 + 0.052 * strand;
    const z = 39.09 + 0.088 * strand;
    const length = 1.01 + strand * 0.38;
    rail(s, [x, floor + 2.99, z], [x + 0.095, floor + 2.99 - length, z - 0.02], 0.009, "#5b623e");
    for (let i = 0; i < 5; i++) {
      const sign = (i + strand) % 2 ? 1 : -1;
      s.c.box(
        x + 0.016 * i + sign * 0.041,
        floor + 2.919 - ((i + 0.3) * length) / 5,
        z + 0.039 * sign,
        0.088 + ((i + strand) % 3) * 0.012,
        0.018,
        0.047,
        greens[(i + strand) % greens.length]!,
        0.21 * strand,
        sign * 0.46,
      );
    }
  }
  for (const [i, x] of [10.24, 14.65].entries()) {
    s.box(x, 35.633, 0.61, 0.057, floor + 1.353, floor + 2.455, edge);
    s.box(x, 35.664, 0.557, 0.019, floor + 1.378, floor + 2.429, "#c7b99f");
    s.box(x, 35.675, 0.41, 0.012, floor + 1.497, floor + 2.309, i % 2 ? "#aa9f7a" : "#c0a885");
    s.box(x + 0.028, 35.684, 0.073, 0.01, floor + 1.635, floor + 2.108, "#7f8060");
    s.box(x - 0.064, 35.684, 0.082, 0.01, floor + 1.78, floor + 2.228, "#927a5f");
  }
}

export function hansen(s: Site) {
  const prev = s.axes;
  s.at(west, "427 咖啡厅");
  finishes(s);
  teaSeating(s);
  serviceBar(s);
  decor(s);
  grand(s, 18.7, 40.4, floor, 1.84);
  s.at(prev);
}
