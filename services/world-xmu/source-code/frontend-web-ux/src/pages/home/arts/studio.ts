import { ridge } from "../campus";
import { frame, type Site } from "./frame";
import type { Room } from "./school";

const oak = "#b38760";
const plywood = "#c4a075";
const iron = "#414748";
const fern = "#596b63";
const putty = "#ded6c5";
const paper = "#eee5d2";
const chalk = "#faf5e9";
const lamp = "#fff4d1";

type Mark = [x: number, y: number, width: number, height: number, color: string, roll?: number];
type Study = { ground: string; marks: Mark[] };

// Coordinates are fractions of the canvas. The layers are original studies
// made for these rooms, with edges and colours that read from the doorway.
const inlay: Study = {
  ground: "#403033",
  marks: [
    [-0.18, -0.09, 0.53, 0.56, "#733631", -0.13],
    [0.26, 0.035, 0.32, 0.75, "#54353c", -0.11],
    [-0.06, -0.15, 0.64, 0.22, "#a24d37", 0.24],
    [-0.16, -0.02, 0.47, 0.077, "#c57b51", 0.42],
    [0.08, 0.018, 0.44, 0.054, "#997044", 0.31],
    [0.23, 0.1, 0.38, 0.18, "#ab6344", -0.37],
    [0.08, 0.23, 0.28, 0.09, "#ae8553", 0.68],
    [0.19, 0.29, 0.13, 0.044, "#e3c39b", 0.55],
    [0.29, 0.22, 0.083, 0.025, "#e7d9c1", -0.36],
    [0.29, -0.1, 0.06, 0.019, "#ccae86", 0.52],
    [-0.31, 0.17, 0.135, 0.064, "#b0805b", -0.17],
    [-0.26, 0.27, 0.087, 0.043, "#d1bd9f", 0.65],
    [-0.06, -0.26, 0.34, 0.022, "#452b26", 0.2],
    [0.16, -0.33, 0.45, 0.014, "#be9362", -0.15],
    [0.13, -0.38, 0.28, 0.012, "#8f6b48", -0.15],
  ],
};
const shell: Study = {
  ground: "#2e3a36",
  marks: [
    [-0.18, 0.12, 0.46, 0.56, "#41574c", 0.14],
    [0.24, -0.034, 0.33, 0.57, "#544943", -0.23],
    [-0.12, -0.158, 0.59, 0.15, "#425f63", 0.25],
    [0.021, -0.073, 0.67, 0.061, "#718581", 0.32],
    [0.092, 0.069, 0.53, 0.037, "#ba9d74", 0.52],
    [-0.09, 0.14, 0.32, 0.043, "#a98f6e", 0.52],
    [-0.014, 0.165, 0.22, 0.015, "#d8cbb4", 0.69],
    [0.196, 0.254, 0.13, 0.05, "#d3cbb9", -0.7],
    [0.243, 0.201, 0.112, 0.026, "#a1b5a9", -0.51],
    [0.291, 0.176, 0.069, 0.029, "#c7b49b", -0.51],
    [-0.234, -0.217, 0.14, 0.041, "#899d8d", -0.55],
    [-0.286, -0.194, 0.12, 0.018, "#c7af8c", -0.55],
    [-0.308, 0.296, 0.085, 0.015, "#be9b73", 0.31],
    [0.328, -0.3, 0.116, 0.016, "#947958", 0.54],
  ],
};
const coast: Study = {
  ground: "#d5c2ae",
  marks: [
    [0, 0.25, 0.99, 0.35, "#bca8b0"],
    [0, 0.137, 0.98, 0.11, "#d5ac9f"],
    [-0.155, 0.09, 0.64, 0.043, "#e8cbad", 0.03],
    [0.23, 0.154, 0.32, 0.023, "#edd2b7", -0.08],
    [0, -0.15, 0.99, 0.48, "#566d78"],
    [0.14, -0.29, 0.69, 0.24, "#406071", -0.17],
    [-0.22, -0.11, 0.52, 0.27, "#849895", 0.16],
    [-0.24, -0.017, 0.5, 0.059, "#506875", 0.09],
    [0.28, -0.035, 0.38, 0.033, "#5d727c", -0.085],
    [-0.13, -0.18, 0.6, 0.061, "#a1aaa1", -0.17],
    [0.03, -0.25, 0.48, 0.029, "#c6c1a9", -0.15],
    [-0.16, -0.302, 0.54, 0.045, "#789195", -0.21],
    [0.22, -0.387, 0.48, 0.069, "#304f60", -0.13],
    [-0.18, -0.42, 0.53, 0.05, "#617883", 0.05],
  ],
};
const windowLight: Study = {
  ground: "#c19f86",
  marks: [
    [-0.24, 0.009, 0.46, 0.86, "#d1ab8e", -0.047],
    [0.249, 0.134, 0.43, 0.529, "#778d88", -0.07],
    [0.226, 0.201, 0.301, 0.318, "#a9ada0", -0.076],
    [0.248, 0.115, 0.35, 0.044, "#c8ab89", -0.065],
    [0.25, -0.03, 0.41, 0.053, "#5d7777", -0.065],
    [0.359, 0.192, 0.029, 0.397, "#536f73", 0.072],
    [-0.1, -0.312, 0.68, 0.175, "#8a6154", 0.16],
    [-0.116, -0.244, 0.68, 0.047, "#b98767", 0.164],
    [-0.256, -0.091, 0.29, 0.262, "#a95d4a", -0.16],
    [-0.277, -0.036, 0.215, 0.192, "#c47658", -0.16],
    [-0.163, 0.019, 0.045, 0.184, "#ad604c", -0.28],
    [-0.209, 0.119, 0.187, 0.037, "#dfb28b", 0.21],
    [0.295, -0.234, 0.217, 0.036, "#c49c74", 0.15],
    [-0.33, -0.362, 0.207, 0.02, "#ae7961", 0.18],
  ],
};
const vessels: Study = {
  ground: "#c3a17e",
  marks: [
    [0, 0.204, 0.985, 0.55, "#dcc8a2"],
    [-0.29, 0.06, 0.38, 0.64, "#be9b7c", -0.05],
    [0, -0.345, 0.99, 0.26, "#a57755"],
    [-0.038, -0.19, 0.67, 0.116, "#8e5d4c", -0.03],
    [-0.12, 0.018, 0.23, 0.38, "#a25543", 0.1],
    [-0.17, 0.048, 0.12, 0.29, "#be7353", 0.1],
    [-0.15, 0.24, 0.113, 0.098, "#ac654c", 0.14],
    [-0.156, 0.265, 0.106, 0.018, "#5e4740", 0.14],
    [0.15, 0.097, 0.18, 0.26, "#697975", -0.09],
    [0.17, 0.129, 0.09, 0.2, "#a2a18a", -0.09],
    [0.137, 0.244, 0.08, 0.068, "#75837b", -0.09],
    [0.14, -0.12, 0.272, 0.084, "#b69b70", -0.04],
    [0.12, -0.072, 0.23, 0.035, "#ded1a8", -0.04],
    [0.305, -0.23, 0.2, 0.013, "#ceab82", -0.16],
    [-0.28, -0.29, 0.23, 0.027, "#bd906d", -0.12],
  ],
};
const charcoal: Study = {
  ground: "#ece3cc",
  marks: [
    [-0.07, -0.02, 0.42, 0.019, "#967f6b", 0.93],
    [0.032, 0.085, 0.29, 0.009, "#8a7f72", -0.9],
    [-0.019, -0.169, 0.33, 0.018, "#6a635a", -0.085],
  ],
};
const underpainting: Study = {
  ground: "#e2cfab",
  marks: [
    [-0.264, -0.08, 0.318, 0.52, "#bb9168", -0.17],
    [0.15, 0.043, 0.2, 0.28, "#ad724f", 0.13],
    [-0.06, -0.191, 0.73, 0.055, "#94684f", -0.062],
    [0.133, 0.214, 0.086, 0.096, "#b8875c", 0.13],
  ],
};

function picture(
  s: Site,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  study: Study,
  tilt = 0,
  edging = plywood,
) {
  s.c.box(x, y, z - 0.015, w + 0.034, h + 0.034, 0.03, edging, 0, 0, tilt);
  s.c.box(x, y, z, w, h, 0.018, study.ground, 0, 0, tilt);
  const sine = Math.sin(tilt);
  const cosine = Math.cos(tilt);
  for (const [i, [u, v, width, height, color, roll = 0]] of study.marks.entries()) {
    const offset = 0.012 + i * 0.0013;
    s.c.box(
      x + u * w,
      y + v * h * cosine - offset * sine,
      z + v * h * sine + offset * cosine,
      w * width,
      h * height,
      0.0024,
      color,
      0,
      roll,
      tilt,
    );
  }
}

function wallPicture(
  s: Site,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  yaw: number,
  study: Study,
) {
  const axes = s.axes;
  s.at(frame(axes, x, z, yaw));
  picture(s, 0, 0, y, w, h, study, 0, "#665043");
  s.at(axes);
}

function easel(
  s: Site,
  x: number,
  z: number,
  y: number,
  w: number,
  h: number,
  yaw: number,
  study: Study,
) {
  const axes = s.axes;
  s.at(frame(axes, x, z, yaw));
  const support = study === inlay ? "#665043" : oak;
  for (const side of [-1, 1]) {
    s.c.box(
      side * w * 0.255,
      y + 0.855,
      -0.126,
      0.053,
      1.73,
      0.055,
      support,
      0,
      side * 0.19,
      -0.13,
    );
  }
  s.c.box(0, y + 0.805, -0.349, 0.06, 1.68, 0.058, support, 0, 0, 0.308);
  s.c.box(0, y + 1.08, -0.153, 0.061, 1.96, 0.051, support, 0, 0, -0.133);
  s.box(0, -0.069, w + 0.08, 0.185, y + 0.794, y + 0.843, support);
  s.box(0, -0.089, 0.16, 0.097, y + 0.854 + h, y + 0.898 + h, support);
  picture(s, 0, -0.013, y + 0.844 + h / 2, w, h, study, -0.133, support);
  s.block(0, -0.248, Math.max(w, 0.95), 0.869, y, y + 2.066);
  s.at(axes);
}

function stool(s: Site, x: number, z: number, y: number, seat = oak) {
  s.column(x, z, 0.229, y + 0.455, y + 0.501, seat, false);
  s.column(x, z, 0.038, y + 0.052, y + 0.455, iron, false);
  s.box(x, z, 0.431, 0.062, y + 0.023, y + 0.068, iron, 0.46);
  s.box(x, z, 0.062, 0.431, y + 0.023, y + 0.068, iron, 0.46);
  s.block(x, z, 0.448, 0.448, y, y + 0.501);
}

function bench(
  s: Site,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  surface = plywood,
  height = 0.844,
) {
  s.box(x, z, w, d, y + height - 0.046, y + height, surface);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      s.box(
        x + a * (w / 2 - 0.095),
        z + b * (d / 2 - 0.083),
        0.062,
        0.061,
        y,
        y + height - 0.027,
        iron,
      );
    }
  }
  s.block(x, z, w, d, y, y + height);
}

function cupboard(s: Site, x: number, z: number, y: number, w: number, d: number, color = fern) {
  s.box(x, z, w, d, y + 0.051, y + 0.79, color);
  s.box(x, z, w + 0.046, d + 0.023, y + 0.79, y + 0.831, oak);
  s.box(x, z - 0.02, w - 0.03, d - 0.026, y, y + 0.051, iron);
  const drawers = w > 1.5 ? 3 : 2;
  for (let i = 0; i < drawers; i++) {
    const step = w / drawers;
    const at = x - w / 2 + (i + 0.5) * step;
    s.box(at, z + d / 2, step - 0.025, 0.026, y + 0.078, y + 0.754, color);
    s.box(at, z + d / 2 + 0.022, 0.163, 0.025, y + 0.614, y + 0.642, putty);
  }
  s.block(x, z, w + 0.046, d + 0.023, y, y + 0.831);
}

function openRack(s: Site, x: number, z: number, y: number, w: number, h: number) {
  const depth = 0.46;
  s.box(x, z - 0.207, w, 0.045, y, y + h, "#65584b");
  for (const edge of [-1, 1]) s.box(x + edge * (w / 2 - 0.026), z, 0.052, depth, y, y + h, oak);
  for (const shelf of [0.055, h * 0.33, h * 0.66, h - 0.047]) {
    s.box(x, z, w - 0.104, depth, y + shelf, y + shelf + 0.047, plywood);
  }
  s.block(x, z, w, depth, y, y + h);
}

function page(s: Site, x: number, z: number, y: number, w: number, d: number, yaw: number) {
  s.box(x, z, w + 0.019, d + 0.013, y, y + 0.012, "#9e8b74", yaw);
  s.box(x - 0.006, z + 0.008, w, d, y + 0.012, y + 0.021, paper, yaw + 0.06);
  s.box(x + 0.007, z + 0.003, w * 0.98, d * 0.97, y + 0.021, y + 0.024, chalk, yaw);
}

function brushPot(s: Site, x: number, z: number, y: number, color: string) {
  s.column(x, z, 0.073, y, y + 0.122, color, false);
  s.column(x, z, 0.066, y + 0.119, y + 0.132, "#56564f", false);
  for (const [i, roll] of [-0.28, 0.06, 0.2, 0.28].entries()) {
    const p = x + (i - 1.5) * 0.027;
    const q = z + (i % 2 ? 0.021 : -0.022);
    const top = y + 0.252 + i * 0.019;
    s.c.box(
      p,
      top - 0.083,
      q,
      0.011,
      0.164,
      0.011,
      i % 2 ? plywood : "#6a4130",
      0,
      roll,
      -0.08 * i,
    );
    s.c.box(
      p - Math.sin(roll) * 0.082,
      top,
      q - 0.008 * i,
      0.013,
      0.034,
      0.014,
      "#705644",
      0,
      roll,
      -0.08 * i,
    );
  }
}

function pigment(s: Site, x: number, z: number, y: number, colors: readonly string[]) {
  for (const [i, color] of colors.entries()) {
    const u = x + i * 0.12;
    const v = z + (i % 2) * 0.037;
    const h = 0.073 + (i % 3) * 0.021;
    s.column(u, v, 0.044, y, y + h, color, false);
    s.column(u, v, 0.047, y + h, y + h + 0.019, iron, false);
  }
}

function strip(s: Site, x: number, z: number, y: number, w: number) {
  s.box(x, z, w, 0.141, y - 0.081, y, "#aaa9a0");
  s.box(x, z, w - 0.09, 0.101, y - 0.089, y - 0.081, lamp);
}

function suspendedStrip(s: Site, x: number, z: number, y: number, w: number) {
  for (const side of [-1, 1]) {
    s.box(x + side * w * 0.37, z, 0.019, 0.021, y + 3.423, y + 3.628, iron);
  }
  strip(s, x, z, y + 3.429, w);
}

function lacquerRoom(s: Site, { d, w, y }: Room) {
  for (const [i, x] of [-1.78, 1.78].entries()) {
    const z = i === 0 ? -3.35 : -3.14;
    bench(s, x, z, y, 1.71, 1.03, "#87684f");
    s.box(x, z - 0.39, 1.56, 0.054, y + 0.108, y + 0.222, oak);
    s.box(x, z, 1.19, 0.72, y + 0.844, y + 0.85, "#504a45", i === 0 ? 0.03 : -0.02);
    s.box(
      x - 0.287,
      z + 0.123,
      0.49,
      0.327,
      y + 0.85,
      y + 0.872,
      i === 0 ? "#a14936" : "#3d4042",
      -0.075,
    );
    s.box(
      x - 0.287,
      z + 0.123,
      0.431,
      0.277,
      y + 0.872,
      y + 0.874,
      i === 0 ? "#ba6949" : "#535352",
      -0.075,
    );
    page(s, x + 0.323, z + 0.192, y + 0.85, 0.289, 0.225, 0.11);
    brushPot(s, x + 0.584, z - 0.284, y + 0.844, "#8a927d");
    pigment(s, x - 0.57, z - 0.297, y + 0.85, ["#d5b082", "#90553e", "#514044", "#af754c"]);
    stool(s, x - 0.16, z + 0.88, y);
    stool(s, x + 0.21, z - 0.97, y, "#7b8076");
    suspendedStrip(s, x, z, y, 2.13);
  }
  suspendedStrip(s, 0, -6.01, y, 2.62);
  easel(s, 0.09, -d + 1.49, y, 1.38, 1.001, -0.06, inlay);
  cupboard(s, -0.12, -d + 0.363, y, 3.89, 0.49, "#65574d");
  pigment(s, -0.77, -d + 0.34, y + 0.831, ["#b4986f", "#654746", "#ba835d", "#5d625d", "#a65a45"]);

  const wall = w / 2 - 0.158;
  const axes = s.axes;
  s.at(frame(axes, -wall + 0.31, -5.91, Math.PI / 2));
  openRack(s, 0, 0, y, 2.51, 1.94);
  const glazes = [
    "#534042",
    "#7b4740",
    "#ac6150",
    "#b5835e",
    "#d3b683",
    "#849189",
    "#485a57",
    "#472d30",
  ];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < glazes.length; col++) {
      const u = (col - 3.5) * 0.276;
      const height = 0.18 + (col % 3) * 0.03;
      const v = y + (row === 0 ? 0.102 : row * 1.94 * 0.33 + 0.047);
      s.box(u, 0.15, 0.206, 0.118, v, v + height, glazes[(col + row * 3) % glazes.length]!);
      s.box(u, 0.214, 0.135, 0.008, v + 0.034, v + 0.054, "#c7b496");
    }
  }
  s.at(axes);
  wallPicture(s, wall, -5.68, y + 1.66, 1.37, 0.87, -Math.PI / 2, shell);
  wallPicture(s, wall, -4.34, y + 1.61, 0.912, 0.73, -Math.PI / 2, inlay);
}

function oilRoom(s: Site, { id, d, w, y }: Room) {
  if (id !== "E602") {
    const side = id === "E601" ? -1 : 1;
    const z = -d * 0.53;
    easel(s, side * 1.71, z, y, 1.06, 0.859, -side * 0.19, underpainting);
    stool(s, side * 1.66, z + 0.9, y);
    bench(s, -side * 2.45, z - 0.28, y, 1.39, 0.76);
    pigment(s, -side * 2.65, z - 0.46, y + 0.844, ["#a96b4d"]);
    strip(s, 0, z, y + 3.631, 2.16);
    return;
  }
  const near = -3.36;
  easel(s, -1.77, near, y, 1.04, 0.805, 0.21, coast);
  easel(s, 1.85, near - 0.24, y, 1.01, 0.83, -0.23, vessels);
  easel(s, 0.17, -d + 1.53, y, 1.49, 0.91, -0.064, windowLight);
  stool(s, -1.63, near + 0.88, y, "#a28870");
  stool(s, 1.78, near + 0.59, y, "#7b8178");
  for (const [i, x] of [-w / 2 + 0.79, w / 2 - 0.79].entries()) {
    const z = -d + 0.56;
    cupboard(s, x, z, y, 1.25, 0.68, i === 0 ? "#687265" : "#756457");
    page(s, x + 0.26, z + 0.07, y + 0.831, 0.36, 0.293, 0.15);
    pigment(s, x - 0.43, z - 0.18, y + 0.831, ["#8d5143", "#a88755", "#586d79"]);
    suspendedStrip(s, x * 0.55, -4.84, y, 2.19);
  }
  easel(s, -2.64, -5.32, y, 0.94, 1.021, 0.33, underpainting);
  easel(s, 2.6, -5.66, y, 1.05, 0.798, -0.26, charcoal);
  stool(s, -2.48, -4.5, y);
  stool(s, 2.61, -4.81, y);
  suspendedStrip(s, 0, -1.98, y, 2.13);
  const wall = w / 2 - 0.154;
  wallPicture(s, wall, -6.03, y + 1.81, 1.62, 0.942, -Math.PI / 2, windowLight);
  wallPicture(s, -wall, -4.73, y + 1.73, 1.45, 0.867, Math.PI / 2, charcoal);
  const axes = s.axes;
  for (const side of [-1, 1]) {
    s.at(frame(axes, side * (wall - 0.48), -2.11, (-side * Math.PI) / 2));
    bench(s, 0, 0, y, 1.28, 0.71, side === -1 ? plywood : "#b7b4a6");
    page(s, -0.334, 0.09, y + 0.844, 0.316, 0.281, -0.127);
    brushPot(s, 0.477, -0.09, y + 0.844, side === -1 ? "#a28260" : "#667979");
    s.box(0.041, 0.049, 0.37, 0.294, y + 0.844, y + 0.856, "#b29b76", 0.098);
    for (const [i, col] of ["#e2d3b7", "#a76046", "#c79351", "#566d76"].entries()) {
      s.c.add(ridge, -0.086 + i * 0.081, y + 0.861, 0.114 - i * 0.053, 0.024, 0.012, 0.019, col);
    }
  }
  s.at(axes);
}

function sculptureRoom(s: Site, y: number) {
  const pedestal = (x: number, z: number, width: number, top: number) => {
    s.box(x, z, width + 0.08, width + 0.08, y, y + 0.067, "#514e46");
    s.box(x, z, width, width, y + 0.067, y + top, "#b1a697");
    s.box(x, z, width + 0.044, width + 0.044, y + top, y + top + 0.04, "#73685d");
    s.block(x, z, width + 0.08, width + 0.08, y, y + top + 0.68);
    return y + top + 0.04;
  };
  const pale = "#dbd1bf";
  const left = pedestal(-4.9, -2.89, 0.88, 0.83);
  s.c.add(ridge, -4.91, left + 0.235, -2.897, 0.313, 0.249, 0.189, pale, -0.18, -0.13, 0.12);
  s.c.add(ridge, -4.99, left + 0.449, -2.862, 0.085, 0.107, 0.084, pale, -0.22, -0.16);
  s.c.add(ridge, -5.018, left + 0.574, -2.859, 0.113, 0.143, 0.117, "#e1d7c8", -0.33, -0.17);
  s.c.add(ridge, -5.053, left + 0.557, -2.752, 0.026, 0.039, 0.038, "#dfd4c3", -0.29, -0.16);

  const right = pedestal(5.25, -3.91, 1.06, 0.67);
  s.c.add(ridge, 5.38, right + 0.402, -3.91, 0.205, 0.482, 0.133, "#a48162", -0.32, -0.42);
  s.c.add(ridge, 5.17, right + 0.255, -3.91, 0.17, 0.324, 0.141, "#876f60", -0.32, 0.54);
  s.c.add(ridge, 5.35, right + 0.121, -3.79, 0.301, 0.157, 0.149, "#ad8d6b", -0.39, 0.1);

  for (const [i, x] of [-5.19, 5.79, -3.65, 5.07].entries()) {
    const z = i < 2 ? -7.41 : -12.97;
    bench(s, x, z, y, 2.35, 1.22, i % 2 ? "#87705a" : "#a28c70", 0.932);
    s.box(x, z - 0.394, 2.12, 0.112, y + 0.227, y + 0.31, oak);
    s.box(x, z, 1.68, 0.816, y + 0.932, y + 0.938, i % 2 ? "#4d504a" : "#b7b19e", 0.029);
    brushPot(s, x - 0.834, z - 0.208, y + 0.938, "#737875");
    page(s, x + 0.704, z + 0.257, y + 0.938, 0.374, 0.27, -0.17);
    for (const [j, color] of [pale, "#bf9a7d", "#a8886e"].entries()) {
      const u = x - 0.46 + j * 0.423,
        radius = 0.14 + j * 0.035;
      s.c.add(
        ridge,
        u,
        y + 1.044,
        z + j * 0.037,
        radius,
        0.132 + j * 0.026,
        0.126,
        color,
        j * 0.74,
      );
    }
    stool(s, x + 0.59, z + 1.06, y);
    for (const side of [-1, 1]) {
      s.box(x + side * 0.78, z, 0.027, 0.029, y + 4.06, y + 5.019, iron);
    }
    strip(s, x, z, y + 4.07, 2.22);
  }
  openRack(s, 5.39, -15.42, y, 3.52, 2.14);
  for (let i = 0; i < 6; i++) {
    const x = 4.07 + i * 0.525;
    s.box(x, -15.37, 0.357, 0.301, y + 0.762, y + 1.032, i % 2 ? "#8a6653" : "#73766b");
    s.box(x, -15.37, 0.391, 0.322, y + 1.021, y + 1.047, "#968878");
    s.c.add(ridge, x, y + 1.59, -15.39, 0.126, 0.13, 0.127, i % 3 ? pale : "#ba9879", i * 0.71);
  }
}

function drawingRoom(s: Site, { y, d }: Room) {
  easel(s, -1.73, -d * 0.57, y, 0.82, 0.7, 0.18, charcoal);
  stool(s, -1.54, -d * 0.57 + 0.87, y);
  bench(s, 1.76, -d * 0.54, y, 1.44, 0.68);
  page(s, 1.66, -d * 0.54, y + 0.844, 0.35, 0.232, 0.12);
  strip(s, 0, -d * 0.51, y + 3.631, 2.17);
}

function materialsRoom(s: Site, { y, d }: Room, lab: boolean) {
  const z = -d * 0.51;
  bench(s, -1.76, z, y, 1.51, 0.723, lab ? "#c5c2ad" : plywood);
  stool(s, -1.71, z + 0.81, y, "#767d72");
  cupboard(s, 1.69, -d + 0.53, y, 1.23, 0.518, lab ? "#6b7d7d" : "#6a6154");
  if (lab) {
    s.box(-1.89, z - 0.19, 0.199, 0.151, y + 0.844, y + 0.871, iron);
    s.box(-1.89, z - 0.2, 0.044, 0.034, y + 0.87, y + 1.001, iron);
    s.box(-1.89, z - 0.201, 0.411, 0.039, y + 0.963, y + 1.229, "#424b4b");
    s.box(-1.89, z - 0.177, 0.375, 0.009, y + 0.984, y + 1.208, "#94babc");
    s.box(-1.89, z + 0.041, 0.358, 0.111, y + 0.844, y + 0.86, iron);
  } else {
    page(s, -1.54, z + 0.105, y + 0.844, 0.338, 0.249, 0.05);
    s.box(-2.05, z - 0.12, 0.294, 0.313, y + 0.844, y + 1.05, "#a38d69");
    s.box(-2.05, z - 0.12, 0.319, 0.339, y + 1.038, y + 1.062, "#968469");
  }
  strip(s, 0, -d * 0.51, y + 3.631, 2.09);
}

export function studioRoom(s: Site, room: Room) {
  s.at(room.axes);
  switch (room.use) {
    case "paint":
      lacquerRoom(s, room);
      break;
    case "oil":
      oilRoom(s, room);
      break;
    case "drawing":
      drawingRoom(s, room);
      break;
    case "lab":
      materialsRoom(s, room, true);
      break;
    case "studio":
      if (room.id === "雕塑") sculptureRoom(s, room.y);
      else materialsRoom(s, room, false);
      break;
  }
}
